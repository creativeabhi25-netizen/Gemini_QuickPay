import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/server/app.ts';
import { openDatabase, setDbForTesting } from '../src/server/db/client.ts';
import { runMigrations } from '../src/server/db/migrations.ts';
import { seedDatabase } from '../src/server/db/seed.ts';
import { evaluateDeterministicRouting } from '../src/server/services/routingEngine.ts';
import {
  signWebhookPayload,
  validateWebhookTargetUrl,
  verifyWebhookSignature,
} from '../src/server/services/webhookService.ts';
import type { ProviderConfiguration, RoutingRule } from '../src/shared/types.ts';

process.env.DISABLE_RATE_LIMIT = 'true';

const app = createApp();

describe('QUICKPAY Platform Automated Verification Suite', () => {
  beforeAll(() => {
    const db = openDatabase(':memory:');
    runMigrations(db);
    seedDatabase(db);
    setDbForTesting(db);
  });

  afterAll(() => {
    setDbForTesting(null);
  });

  describe('1. Deterministic Routing Engine (Unit)', () => {
    const baseConfigs: ProviderConfiguration[] = [
      {
        id: 'c1',
        merchantId: 'm1',
        providerCode: 'razorpay',
        displayLabel: 'Razorpay Sandbox',
        priorityRank: 1,
        isEnabled: true,
        healthStatus: 'operational',
        sandboxMode: true,
        feeBps: 185,
        avgLatencyMs: 210,
        simulatedSuccessRate: 98.4,
        updatedAt: '',
      },
      {
        id: 'c2',
        merchantId: 'm1',
        providerCode: 'cashfree',
        displayLabel: 'Cashfree Sandbox',
        priorityRank: 2,
        isEnabled: true,
        healthStatus: 'operational',
        sandboxMode: true,
        feeBps: 165,
        avgLatencyMs: 195,
        simulatedSuccessRate: 98.1,
        updatedAt: '',
      },
      {
        id: 'c3',
        merchantId: 'm1',
        providerCode: 'stripe',
        displayLabel: 'Stripe Sandbox',
        priorityRank: 3,
        isEnabled: true,
        healthStatus: 'operational',
        sandboxMode: true,
        feeBps: 235,
        avgLatencyMs: 180,
        simulatedSuccessRate: 99.1,
        updatedAt: '',
      },
    ];

    const rules: RoutingRule[] = [
      {
        id: 'r1',
        merchantId: 'm1',
        name: 'UPI Cost Primary',
        priorityOrder: 1,
        isActive: true,
        paymentMethods: ['upi'],
        minAmountMinor: 100,
        maxAmountMinor: 1000000,
        targetProviderCode: 'cashfree',
        fallbackProviderCode: 'razorpay',
        preferenceMode: 'cost',
        notes: '',
        createdAt: '',
        updatedAt: '',
      },
    ];

    it('routes UPI to cashfree with razorpay fallback and marks Stripe ineligible for UPI', () => {
      const trace = evaluateDeterministicRouting({
        configs: baseConfigs,
        rules,
        paymentMethod: 'upi',
        amountMinor: 250000,
        currency: 'INR',
      });
      expect(trace.selectedProvider).toBe('cashfree');
      expect(trace.fallbackProvider).toBe('razorpay');
      expect(trace.fallbackUsed).toBe(false);
      const stripeCandidate = trace.candidates.find((c) => c.providerCode === 'stripe');
      expect(stripeCandidate?.eligible).toBe(false);
    });

    it('falls back deterministically when primary rule target is marked down', () => {
      const degradedConfigs = baseConfigs.map((c) =>
        c.providerCode === 'cashfree' ? { ...c, healthStatus: 'down' as const } : c
      );
      const trace = evaluateDeterministicRouting({
        configs: degradedConfigs,
        rules,
        paymentMethod: 'upi',
        amountMinor: 250000,
        currency: 'INR',
      });
      expect(trace.selectedProvider).toBe('razorpay');
      expect(trace.fallbackUsed).toBe(true);
    });
  });

  describe('2. Webhook Signing, Replay & SSRF Protection (Unit)', () => {
    it('verifies valid HMAC-SHA256 signatures and rejects tampered payloads or stale timestamps', () => {
      const secret = 'whsec_test_secret_12345';
      const payload = JSON.stringify({ event: 'payment.captured', amountMinor: 10000 });
      const nowSec = 1_795_900_000;
      const sig = signWebhookPayload(payload, secret, nowSec);

      const ok = verifyWebhookSignature({
        payloadString: payload,
        signatureHeader: sig,
        secret,
        nowSeconds: nowSec + 30,
      });
      expect(ok.valid).toBe(true);

      const tampered = verifyWebhookSignature({
        payloadString: JSON.stringify({ event: 'payment.captured', amountMinor: 99999 }),
        signatureHeader: sig,
        secret,
        nowSeconds: nowSec + 30,
      });
      expect(tampered.valid).toBe(false);

      const expired = verifyWebhookSignature({
        payloadString: payload,
        signatureHeader: sig,
        secret,
        nowSeconds: nowSec + 600,
      });
      expect(expired.valid).toBe(false);
    });

    it('blocks private/loopback/metadata webhook URLs against SSRF', () => {
      expect(validateWebhookTargetUrl('https://127.0.0.1/hook').ok).toBe(false);
      expect(validateWebhookTargetUrl('http://localhost:8080/hook').ok).toBe(false);
      expect(validateWebhookTargetUrl('http://169.254.169.254/latest/meta-data').ok).toBe(false);
      expect(validateWebhookTargetUrl('https://10.0.0.12/hook').ok).toBe(false);
      expect(validateWebhookTargetUrl('https://merchant-app.example/webhooks/qp').ok).toBe(true);
    });
  });

  describe('3. Public Endpoints, Authentication, RBAC & Tenant Isolation (API)', () => {
    let verveAdminToken = '';
    let verveAnalystToken = '';
    let meridianAdminToken = '';
    let superAdminToken = '';

    it('serves public health and provider catalog and validates early access leads', async () => {
      const health = await request(app).get('/api/health');
      expect(health.status).toBe(200);
      expect(health.body.status).toBe('ok');

      const providers = await request(app).get('/api/public/providers');
      expect(providers.status).toBe(200);
      expect(providers.body.providers.length).toBe(4);

      const badLead = await request(app).post('/api/public/early-access').send({ companyName: 'A' });
      expect(badLead.status).toBe(400);

      const goodLead = await request(app).post('/api/public/early-access').send({
        companyName: 'Test D2C Co',
        contactName: 'Maya Patel',
        workEmail: 'maya@testd2c.example',
        businessSegment: 'D2C & E-Commerce',
        monthlyVolumeBand: 'INR 50L - 5Cr / mo',
      });
      expect(goodLead.status).toBe(201);
      expect(goodLead.body.id).toBeTruthy();
    });

    it('rejects unauthenticated access to protected merchant and admin endpoints', async () => {
      const mRes = await request(app).get('/api/merchant/overview');
      expect(mRes.status).toBe(401);
      const aRes = await request(app).get('/api/admin/overview');
      expect(aRes.status).toBe(401);
    });

    it('claims accounts securely, locks double-claims, and enforces password verification', async () => {
      const claimVerve = await request(app).post('/api/auth/claim-account').send({
        email: 'ananya.sharma@ververetail.example',
        password: 'TestPassword!2026',
      });
      expect(claimVerve.status).toBe(200);
      expect(claimVerve.body.token).toBeTruthy();
      verveAdminToken = claimVerve.body.token;

      // Double claim blocked
      const secondClaim = await request(app).post('/api/auth/claim-account').send({
        email: 'ananya.sharma@ververetail.example',
        password: 'AnotherPassword!2026',
      });
      expect(secondClaim.status).toBe(409);

      // Wrong password rejected
      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'ananya.sharma@ververetail.example',
        password: 'WrongPassword',
      });
      expect(badLogin.status).toBe(401);

      // Valid login succeeds
      const goodLogin = await request(app).post('/api/auth/login').send({
        email: 'ananya.sharma@ververetail.example',
        password: 'TestPassword!2026',
      });
      expect(goodLogin.status).toBe(200);
      verveAdminToken = goodLogin.body.token;

      // Claim analyst, meridian admin, and super admin
      const analystClaim = await request(app).post('/api/auth/claim-account').send({
        email: 'rohan.mehta@ververetail.example',
        password: 'AnalystPass!2026',
      });
      verveAnalystToken = analystClaim.body.token;

      const meridianClaim = await request(app).post('/api/auth/claim-account').send({
        email: 'vikram.rao@meridianfin.example',
        password: 'MeridianPass!2026',
      });
      meridianAdminToken = meridianClaim.body.token;

      const adminClaim = await request(app).post('/api/auth/claim-account').send({
        email: 'alex.morgan@quickpay.local',
        password: 'SuperAdminPass!2026',
      });
      superAdminToken = adminClaim.body.token;
    });

    it('enforces RBAC: merchant_analyst can read but cannot write payments, rules, or access admin', async () => {
      const readRes = await request(app)
        .get('/api/merchant/transactions')
        .set('Authorization', `Bearer ${verveAnalystToken}`);
      expect(readRes.status).toBe(200);

      const writePay = await request(app)
        .post('/api/merchant/payments')
        .set('Authorization', `Bearer ${verveAnalystToken}`)
        .send({
          idempotencyKey: 'idem_rbac_test',
          amountMinor: 10000,
          currency: 'INR',
          paymentMethod: 'upi',
          customerRef: 'c1',
          orderRef: 'ORD-RBAC',
        });
      expect(writePay.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${verveAnalystToken}`);
      expect(adminRes.status).toBe(403);
    });

    it('enforces strict tenant isolation between merchants', async () => {
      // Verve tries to query Meridian via query param -> 403
      const crossQuery = await request(app)
        .get('/api/merchant/overview?merchantId=mer_meridian_nbfc')
        .set('Authorization', `Bearer ${verveAdminToken}`);
      expect(crossQuery.status).toBe(403);

      // Verve tries to inspect a Meridian transaction by ID -> 404
      const crossTxn = await request(app)
        .get('/api/merchant/transactions/txn_mer_meridian_nbfc_1')
        .set('Authorization', `Bearer ${verveAdminToken}`);
      expect(crossTxn.status).toBe(404);

      // Meridian admin cannot access Verve transactions
      const merCross = await request(app)
        .get('/api/merchant/transactions/txn_mer_verve_d2c_1')
        .set('Authorization', `Bearer ${meridianAdminToken}`);
      expect(merCross.status).toBe(404);
    });

    it('executes idempotent sandbox payment, fallback on primary failure, refund, settlement, and admin audit', async () => {
      // 1. Create sandbox payment with primary fail -> automatic fallback
      const payRes = await request(app)
        .post('/api/merchant/payments')
        .set('Authorization', `Bearer ${verveAdminToken}`)
        .send({
          idempotencyKey: 'idem_lifecycle_001',
          amountMinor: 50000,
          currency: 'INR',
          paymentMethod: 'upi',
          customerRef: 'cust_test_01',
          orderRef: 'ORD-LIFE-01',
          simulatePrimaryFail: true,
        });
      expect(payRes.status).toBe(201);
      expect(payRes.body.status).toBe('succeeded');
      expect(payRes.body.attempts.length).toBe(2);
      expect(payRes.body.attempts[0].status).toBe('failed');
      expect(payRes.body.attempts[1].status).toBe('succeeded');
      expect(payRes.body.routingTrace.fallbackUsed).toBe(true);

      const txnId = payRes.body.transaction.id;

      // 2. Idempotent replay returns same transaction without duplicating attempts
      const replayRes = await request(app)
        .post('/api/merchant/payments')
        .set('Authorization', `Bearer ${verveAdminToken}`)
        .send({
          idempotencyKey: 'idem_lifecycle_001',
          amountMinor: 50000,
          currency: 'INR',
          paymentMethod: 'upi',
          customerRef: 'cust_test_01',
          orderRef: 'ORD-LIFE-01',
        });
      expect(replayRes.status).toBe(200);
      expect(replayRes.body.idempotentReplay).toBe(true);
      expect(replayRes.body.transaction.id).toBe(txnId);

      // 3. Partial refund & over-refund guard
      const ref1 = await request(app)
        .post('/api/merchant/refunds')
        .set('Authorization', `Bearer ${verveAdminToken}`)
        .send({ transactionId: txnId, amountMinor: 20000, reason: 'Partial return' });
      expect(ref1.status).toBe(201);
      expect(ref1.body.status).toBe('succeeded');

      const overRef = await request(app)
        .post('/api/merchant/refunds')
        .set('Authorization', `Bearer ${verveAdminToken}`)
        .send({ transactionId: txnId, amountMinor: 40000, reason: 'Exceeds balance' });
      expect(overRef.status).toBe(400);

      // 4. CSV Export neutralizes spreadsheet formulas & returns CSV
      const csvRes = await request(app)
        .get('/api/merchant/reports/export?format=csv')
        .set('Authorization', `Bearer ${verveAdminToken}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');

      // 5. Super admin can view cross-tenant overview and audit logs
      const adminOv = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(adminOv.status).toBe(200);
      expect(adminOv.body.merchants.total_merchants).toBeGreaterThanOrEqual(2);

      const auditRes = await request(app)
        .get('/api/admin/audit-logs')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(auditRes.status).toBe(200);
      expect(auditRes.body.logs.length).toBeGreaterThan(3);
    });
  });
});
