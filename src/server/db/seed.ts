import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

function daysAgo(d: number): string {
  return new Date(Date.now() - d * 86400_000).toISOString();
}

export function generateSecretHex(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function provisionDefaultProvidersForMerchant(
  db: DatabaseSync,
  merchantId: string,
  now = new Date().toISOString()
): void {
  const insertCfg = db.prepare(`
    INSERT OR IGNORE INTO provider_configurations
      (id, merchant_id, provider_code, display_label, priority_rank, is_enabled, health_status, sandbox_mode, fee_bps, avg_latency_ms, simulated_success_rate, config_meta_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
  `);

  const defaults: Array<[string, string, number, number, string, number, number, number]> = [
    ['razorpay', 'Razorpay Sandbox Adapter', 1, 1, 'operational', 185, 210, 98.4],
    ['payu', 'PayU Sandbox Adapter', 2, 1, 'operational', 175, 245, 97.9],
    ['cashfree', 'Cashfree Sandbox Adapter', 3, 1, 'operational', 165, 195, 98.1],
    ['stripe', 'Stripe Sandbox Adapter', 4, 1, 'operational', 235, 180, 99.1],
  ];

  for (const [code, label, rank, enabled, health, feeBps, latency, rate] of defaults) {
    insertCfg.run(
      `pcfg_${merchantId}_${code}`,
      merchantId,
      code,
      label,
      rank,
      enabled,
      health,
      feeBps,
      latency,
      rate,
      JSON.stringify({ mode: 'sandbox_simulation', note: 'Adapter demonstration only' }),
      now
    );
  }

  const insertRule = db.prepare(`
    INSERT OR IGNORE INTO routing_rules
      (id, merchant_id, name, priority_order, is_active, payment_methods_json, min_amount_minor, max_amount_minor, target_provider_code, fallback_provider_code, preference_mode, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertRule.run(
    `rule_${merchantId}_upi`,
    merchantId,
    'UPI Low-Cost Primary Route',
    1,
    JSON.stringify(['upi']),
    100,
    10000000,
    'cashfree',
    'razorpay',
    'cost',
    'Routes eligible sandbox UPI payments to lowest-fee operational adapter with Razorpay fallback.',
    now,
    now
  );

  insertRule.run(
    `rule_${merchantId}_cards_high`,
    merchantId,
    'High-Value Card & Netbanking Route',
    2,
    JSON.stringify(['card', 'netbanking']),
    50000,
    50000000,
    'razorpay',
    'payu',
    'performance',
    'Routes mid-to-high ticket card and netbanking transactions to highest-reliability sandbox adapter.',
    now,
    now
  );

  insertRule.run(
    `rule_${merchantId}_intl_card`,
    merchantId,
    'Global Card Fallback Rule',
    3,
    JSON.stringify(['card', 'wallet']),
    100,
    50000000,
    'stripe',
    'razorpay',
    'priority',
    'Default deterministic priority route for sandbox card and wallet transactions.',
    now,
    now
  );
}

export function seedMerchantSampleTransactions(
  db: DatabaseSync,
  merchantId: string,
  actorUserId: string | null,
  merchantLabel: string
): void {
  const existingCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM transactions WHERE merchant_id = ?').get(merchantId) as {
      cnt: number;
    }
  ).cnt;
  if (existingCount > 0) return;

  const sampleTxns = [
    { idx: 1, method: 'upi', provider: 'cashfree', amount: 249900, status: 'captured', feeBps: 165, hours: 2, order: 'ORD-8841', cust: 'cust_anita_01', reason: 'Matched rule "UPI Low-Cost Primary Route" (cost mode: 165 bps)' },
    { idx: 2, method: 'card', provider: 'razorpay', amount: 1450000, status: 'captured', feeBps: 185, hours: 5, order: 'ORD-8842', cust: 'cust_arjun_02', reason: 'Matched rule "High-Value Card & Netbanking Route" (performance mode)' },
    { idx: 3, method: 'netbanking', provider: 'payu', amount: 890000, status: 'captured', feeBps: 175, hours: 8, order: 'ORD-8843', cust: 'cust_meera_03', reason: 'Fallback from Razorpay degraded simulation to PayU Sandbox Adapter' },
    { idx: 4, method: 'upi', provider: 'cashfree', amount: 129900, status: 'failed', feeBps: 165, hours: 11, order: 'ORD-8844', cust: 'cust_kabir_04', reason: 'Matched rule "UPI Low-Cost Primary Route"; simulated bank timeout' },
    { idx: 5, method: 'card', provider: 'stripe', amount: 4250000, status: 'captured', feeBps: 235, hours: 18, order: 'ORD-8845', cust: 'cust_neha_05', reason: 'Matched rule "Global Card Fallback Rule" (priority rank 4)' },
    { idx: 6, method: 'wallet', provider: 'payu', amount: 74900, status: 'refunded', feeBps: 175, hours: 26, order: 'ORD-8846', cust: 'cust_vikas_06', reason: 'Default priority selection -> PayU Sandbox Adapter' },
    { idx: 7, method: 'upi', provider: 'razorpay', amount: 319900, status: 'captured', feeBps: 185, hours: 34, order: 'ORD-8847', cust: 'cust_sonal_07', reason: 'Matched rule "UPI Low-Cost Primary Route" fallback -> Razorpay' },
    { idx: 8, method: 'card', provider: 'razorpay', amount: 980000, status: 'captured', feeBps: 185, hours: 48, order: 'ORD-8848', cust: 'cust_dev_08', reason: 'Matched rule "High-Value Card & Netbanking Route"' },
    { idx: 9, method: 'upi', provider: 'cashfree', amount: 189900, status: 'captured', feeBps: 165, hours: 62, order: 'ORD-8849', cust: 'cust_isha_09', reason: 'Matched rule "UPI Low-Cost Primary Route"' },
    { idx: 10, method: 'netbanking', provider: 'payu', amount: 2150000, status: 'captured', feeBps: 175, hours: 78, order: 'ORD-8850', cust: 'cust_ravi_10', reason: 'Matched rule "High-Value Card & Netbanking Route" fallback -> PayU' },
    { idx: 11, method: 'card', provider: 'stripe', amount: 640000, status: 'failed', feeBps: 235, hours: 94, order: 'ORD-8851', cust: 'cust_tara_11', reason: 'Matched rule "Global Card Fallback Rule"; simulated issuer decline' },
    { idx: 12, method: 'upi', provider: 'cashfree', amount: 359900, status: 'captured', feeBps: 165, hours: 115, order: 'ORD-8852', cust: 'cust_om_12', reason: 'Matched rule "UPI Low-Cost Primary Route"' },
  ];

  const insertIntent = db.prepare(`
    INSERT INTO payment_intents
      (id, merchant_id, idempotency_key, amount_minor, currency, payment_method, customer_ref, customer_email, order_ref, description, status, selected_provider_code, routing_reason_json, metadata_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertAttempt = db.prepare(`
    INSERT INTO payment_attempts
      (id, payment_intent_id, merchant_id, attempt_number, provider_code, status, provider_ref, latency_ms, routing_decision, error_code, error_message, request_payload_json, response_payload_json, created_at)
    VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTxn = db.prepare(`
    INSERT INTO transactions
      (id, payment_intent_id, merchant_id, provider_code, payment_method, amount_minor, currency, fee_minor, net_amount_minor, status, provider_txn_id, customer_ref, order_ref, routing_explanation, is_demo_data, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const t of sampleTxns) {
    const ts = hoursAgo(t.hours);
    const intentId = `pi_${merchantId}_${t.idx}`;
    const txnId = `txn_${merchantId}_${t.idx}`;
    const feeMinor = Math.round((t.amount * t.feeBps) / 10000);
    const netMinor = t.amount - feeMinor;
    const intentStatus =
      t.status === 'captured' ? 'succeeded' : t.status === 'refunded' ? 'refunded' : 'failed';

    insertIntent.run(
      intentId,
      merchantId,
      `idem_demo_${merchantId}_${t.idx}`,
      t.amount,
      t.method,
      t.cust,
      `${t.cust}@sandbox.example`,
      t.order,
      `Sandbox demo payment for ${merchantLabel}`,
      intentStatus,
      t.provider,
      JSON.stringify({ summary: t.reason, demo: true }),
      JSON.stringify({ demo: true }),
      ts,
      ts
    );

    insertAttempt.run(
      `att_${merchantId}_${t.idx}`,
      intentId,
      merchantId,
      t.provider,
      t.status === 'failed' ? 'failed' : 'succeeded',
      `${t.provider}_sbx_${10000 + t.idx}`,
      180 + t.idx * 11,
      t.reason,
      t.status === 'failed' ? 'SANDBOX_DECLINE' : null,
      t.status === 'failed' ? 'Simulated sandbox issuer decline' : null,
      JSON.stringify({ amountMinor: t.amount, method: t.method }),
      JSON.stringify({ simulated: true }),
      ts
    );

    insertTxn.run(
      txnId,
      intentId,
      merchantId,
      t.provider,
      t.method,
      t.amount,
      feeMinor,
      netMinor,
      t.status,
      `${t.provider}_txn_${9000 + t.idx}`,
      t.cust,
      t.order,
      t.reason,
      ts,
      ts
    );
  }

  // Refund record for txn #6
  const refundTs = hoursAgo(20);
  db.prepare(`
    INSERT OR IGNORE INTO refunds
      (id, transaction_id, merchant_id, provider_code, amount_minor, currency, reason, status, provider_refund_id, initiated_by_user_id, created_at, updated_at)
    VALUES (?, ?, ?, 'payu', 74900, 'INR', 'Customer requested order cancellation (Sandbox Demo)', 'succeeded', ?, ?, ?, ?)
  `).run(
    `ref_${merchantId}_1`,
    `txn_${merchantId}_6`,
    merchantId,
    `payu_rfnd_${merchantId}_1`,
    actorUserId,
    refundTs,
    refundTs
  );

  // Settlements
  const stl1Id = `stl_${merchantId}_1`;
  const stl2Id = `stl_${merchantId}_2`;
  db.prepare(`
    INSERT OR IGNORE INTO settlements
      (id, merchant_id, provider_code, settlement_ref, gross_amount_minor, fee_minor, refund_deduction_minor, net_amount_minor, currency, txn_count, status, settlement_date, utr_ref, created_at)
    VALUES
      (?, ?, 'cashfree', ?, 799700, 13195, 0, 786505, 'INR', 3, 'settled', ?, ?, ?),
      (?, ?, 'razorpay', ?, 2749900, 50873, 0, 2699027, 'INR', 3, 'processing', ?, ?, ?)
  `).run(
    stl1Id,
    merchantId,
    `STL-CF-${merchantId.slice(-4).toUpperCase()}-01`,
    daysAgo(1).slice(0, 10),
    `SBXUTR${merchantId.slice(-4).toUpperCase()}01`,
    daysAgo(1),
    stl2Id,
    merchantId,
    `STL-RZP-${merchantId.slice(-4).toUpperCase()}-02`,
    new Date().toISOString().slice(0, 10),
    `PENDING-SBX-${merchantId.slice(-4).toUpperCase()}`,
    hoursAgo(4)
  );

  // Reconciliation records
  db.prepare(`
    INSERT OR IGNORE INTO reconciliation_records
      (id, merchant_id, transaction_id, settlement_id, provider_code, expected_amount_minor, settled_amount_minor, variance_minor, match_status, notes, reconciled_at)
    VALUES
      (?, ?, ?, ?, 'cashfree', 245777, 245777, 0, 'matched', 'Exact sandbox settlement match', ?),
      (?, ?, ?, ?, 'razorpay', 1423175, 1423175, 0, 'pending', 'Awaiting scheduled batch settlement', ?),
      (?, ?, ?, NULL, 'payu', 874425, 871925, 2500, 'variance', 'Simulated 25.00 INR fee rounding variance for demonstration', ?)
  `).run(
    `rec_${merchantId}_1`,
    merchantId,
    `txn_${merchantId}_1`,
    stl1Id,
    hoursAgo(2),
    `rec_${merchantId}_2`,
    merchantId,
    `txn_${merchantId}_2`,
    stl2Id,
    hoursAgo(3),
    `rec_${merchantId}_3`,
    merchantId,
    `txn_${merchantId}_3`,
    hoursAgo(6)
  );

  // Webhook event logs
  db.prepare(`
    INSERT OR IGNORE INTO webhook_events
      (id, merchant_id, event_type, source, provider_code, target_url, payload_json, signature_header, delivery_status, http_status, attempt_count, created_at, delivered_at)
    VALUES
      (?, ?, 'payment.captured', 'platform_outbound', 'cashfree', 'https://merchant-sandbox.example/webhooks/quickpay', ?, 't=1795900000,v1=demo_hmac_sha256_signature', 'delivered', 200, 1, ?, ?),
      (?, ?, 'refund.succeeded', 'provider_inbound', 'payu', '/api/webhooks/inbound/payu', ?, 't=1795890000,v1=demo_provider_signature', 'verified', 200, 1, ?, ?)
  `).run(
    `wh_${merchantId}_1`,
    merchantId,
    JSON.stringify({ event: 'payment.captured', transactionId: `txn_${merchantId}_1`, amountMinor: 249900, demo: true }),
    hoursAgo(2),
    hoursAgo(2),
    `wh_${merchantId}_2`,
    merchantId,
    JSON.stringify({ event: 'refund.succeeded', refundId: `ref_${merchantId}_1`, amountMinor: 74900, demo: true }),
    hoursAgo(20),
    hoursAgo(20)
  );
}

export function seedDatabase(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // 1. Roles & Permissions
  const roles: Array<[string, string, string, string, string]> = [
    ['role_super_admin', 'super_admin', 'Super Administrator', 'platform', 'Full platform administration, tenant oversight, and policy governance'],
    ['role_ops_admin', 'ops_admin', 'Operations Administrator', 'platform', 'Platform monitoring, merchant onboarding review, and provider configuration'],
    ['role_merchant_admin', 'merchant_admin', 'Merchant Administrator', 'merchant', 'Full control over own merchant payments, routing, team, and developer settings'],
    ['role_merchant_analyst', 'merchant_analyst', 'Merchant Analyst', 'merchant', 'Read access to transactions, reconciliation, settlements, and analytics reports'],
    ['role_developer', 'developer', 'Developer', 'merchant', 'Access to sandbox API keys, webhooks, payment testing, and technical logs'],
  ];

  const insertRole = db.prepare(
    'INSERT OR IGNORE INTO roles (id, code, name, scope, description) VALUES (?, ?, ?, ?, ?)'
  );
  for (const r of roles) insertRole.run(...r);

  const permissions: Array<[string, string, string]> = [
    ['perm_platform_admin', 'platform:admin', 'Access platform administration console'],
    ['perm_merchant_read', 'merchant:read', 'View merchant dashboard, transactions, and analytics'],
    ['perm_payments_write', 'payments:write', 'Create sandbox payments and trigger simulations'],
    ['perm_refunds_write', 'refunds:write', 'Initiate sandbox refunds'],
    ['perm_routing_write', 'routing:write', 'Create and modify routing rules and provider configs'],
    ['perm_developer_write', 'developer:write', 'Manage sandbox API keys and webhook endpoints'],
    ['perm_team_write', 'team:write', 'Manage merchant users and role assignments'],
    ['perm_profile_write', 'profile:write', 'Update merchant business profile'],
  ];

  const insertPerm = db.prepare(
    'INSERT OR IGNORE INTO permissions (id, code, description) VALUES (?, ?, ?)'
  );
  for (const p of permissions) insertPerm.run(...p);

  const rolePermMap: Record<string, string[]> = {
    role_super_admin: permissions.map((p) => p[0]),
    role_ops_admin: ['perm_platform_admin', 'perm_merchant_read', 'perm_routing_write'],
    role_merchant_admin: [
      'perm_merchant_read',
      'perm_payments_write',
      'perm_refunds_write',
      'perm_routing_write',
      'perm_developer_write',
      'perm_team_write',
      'perm_profile_write',
    ],
    role_merchant_analyst: ['perm_merchant_read'],
    role_developer: ['perm_merchant_read', 'perm_payments_write', 'perm_developer_write'],
  };

  const insertRP = db.prepare(
    'INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)'
  );
  for (const [roleId, perms] of Object.entries(rolePermMap)) {
    for (const permId of perms) insertRP.run(roleId, permId);
  }

  // 2. Payment Providers (Sandbox Adapter Demonstrations)
  const providers: Array<[string, string, string, string, string, string, string, number, string]> = [
    [
      'prov_razorpay',
      'razorpay',
      'Razorpay',
      'Aggregator / Gateway',
      'sandbox_adapter_demo',
      JSON.stringify(['upi', 'card', 'netbanking', 'wallet']),
      JSON.stringify(['INR', 'USD']),
      185,
      'Sandbox adapter demonstration modeling domestic UPI, cards, netbanking, and wallet orchestration flows.',
    ],
    [
      'prov_payu',
      'payu',
      'PayU',
      'Enterprise Gateway',
      'sandbox_adapter_demo',
      JSON.stringify(['upi', 'card', 'netbanking', 'wallet']),
      JSON.stringify(['INR']),
      175,
      'Sandbox adapter demonstration modeling high-volume enterprise gateway authorization and refund lifecycles.',
    ],
    [
      'prov_cashfree',
      'cashfree',
      'Cashfree',
      'UPI & Payouts Gateway',
      'sandbox_adapter_demo',
      JSON.stringify(['upi', 'card', 'netbanking', 'wallet']),
      JSON.stringify(['INR']),
      165,
      'Sandbox adapter demonstration modeling low-cost UPI routing and fast reconciliation simulations.',
    ],
    [
      'prov_stripe',
      'stripe',
      'Stripe',
      'Global Card & Digital Infrastructure',
      'sandbox_adapter_demo',
      JSON.stringify(['card', 'wallet']),
      JSON.stringify(['USD', 'EUR', 'GBP', 'INR']),
      235,
      'Sandbox adapter demonstration modeling international card acceptance and idempotent payment intents.',
    ],
  ];

  const insertProv = db.prepare(`
    INSERT OR IGNORE INTO payment_providers
      (id, code, display_name, category, adapter_status, supported_methods_json, supported_currencies_json, base_fee_bps, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of providers) insertProv.run(...p);

  // 3. Organisations & Merchants (Isolated Tenants)
  db.prepare(`
    INSERT OR IGNORE INTO organisations (id, name, slug, legal_name, industry, country, status, created_at)
    VALUES
      ('org_verve', 'Verve Retail Group', 'verve-retail', 'Verve Consumer Brands Pvt Ltd (Demo)', 'D2C & E-Commerce', 'IN', 'active', ?),
      ('org_meridian', 'Meridian Financial', 'meridian-fin', 'Meridian FinServe NBFC Ltd (Demo)', 'NBFC & Financial Services', 'IN', 'active', ?)
  `).run(daysAgo(20), daysAgo(15));

  db.prepare(`
    INSERT OR IGNORE INTO merchants
      (id, organisation_id, name, merchant_code, business_type, website_url, settlement_currency, onboarding_status, sandbox_enabled, support_email, webhook_url, webhook_secret, created_at, updated_at)
    VALUES
      ('mer_verve_d2c', 'org_verve', 'Verve Retail D2C (Demo)', 'QP_VERVE_SBX', 'D2C Brand & E-Commerce', 'https://ververetail.example', 'INR', 'sandbox_active', 1, 'payments-ops@ververetail.example', 'https://ververetail.example/webhooks/quickpay', ?, ?, ?),
      ('mer_meridian_nbfc', 'org_meridian', 'Meridian FinServe NBFC (Demo)', 'QP_MERIDIAN_SBX', 'NBFC & Lending Collections', 'https://meridianfin.example', 'INR', 'sandbox_active', 1, 'treasury@meridianfin.example', 'https://meridianfin.example/api/webhooks/quickpay', ?, ?, ?)
  `).run(
    `whsec_demo_${generateSecretHex(16)}`,
    daysAgo(20),
    now,
    `whsec_demo_${generateSecretHex(16)}`,
    daysAgo(15),
    now
  );

  // 4. Demo Users (pending_claim with NULL password_hash — zero hardcoded passwords!)
  const seedUsers: Array<[string, string, string, number, string | null, string]> = [
    ['usr_super_admin', 'alex.morgan@quickpay.local', 'Alex Morgan (Platform Super Admin)', 1, null, 'super_admin'],
    ['usr_ops_admin', 'priya.nair@quickpay.local', 'Priya Nair (Operations Admin)', 1, null, 'ops_admin'],
    ['usr_verve_admin', 'ananya.sharma@ververetail.example', 'Ananya Sharma (Verve Merchant Admin)', 0, 'mer_verve_d2c', 'merchant_admin'],
    ['usr_verve_analyst', 'rohan.mehta@ververetail.example', 'Rohan Mehta (Verve Analyst)', 0, 'mer_verve_d2c', 'merchant_analyst'],
    ['usr_verve_dev', 'dev.kapoor@ververetail.example', 'Dev Kapoor (Verve Developer)', 0, 'mer_verve_d2c', 'developer'],
    ['usr_meridian_admin', 'vikram.rao@meridianfin.example', 'Vikram Rao (Meridian Merchant Admin)', 0, 'mer_meridian_nbfc', 'merchant_admin'],
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, email, full_name, password_hash, status, is_platform_admin, created_at, updated_at)
    VALUES (?, ?, ?, NULL, 'pending_claim', ?, ?, ?)
  `);
  const insertMU = db.prepare(`
    INSERT OR IGNORE INTO merchant_users (id, merchant_id, user_id, role_code, status, created_at)
    VALUES (?, ?, ?, ?, 'active', ?)
  `);

  for (const [id, email, fullName, isAdmin, merchantId, roleCode] of seedUsers) {
    insertUser.run(id, email, fullName, isAdmin, daysAgo(14), now);
    if (merchantId) {
      insertMU.run(`mu_${merchantId}_${id}`, merchantId, id, roleCode, daysAgo(14));
    }
  }

  // Record platform admin role mapping in platform_settings if absent
  db.prepare(`
    INSERT OR IGNORE INTO platform_settings (key, value, updated_at)
    VALUES ('platform_admin_role_map', ?, ?)
  `).run(
    JSON.stringify({
      'alex.morgan@quickpay.local': 'super_admin',
      'priya.nair@quickpay.local': 'ops_admin',
    }),
    now
  );

  // 5. Provision providers, rules, transactions, refunds, settlements, recon, webhooks
  provisionDefaultProvidersForMerchant(db, 'mer_verve_d2c', now);
  provisionDefaultProvidersForMerchant(db, 'mer_meridian_nbfc', now);
  seedMerchantSampleTransactions(db, 'mer_verve_d2c', 'usr_verve_admin', 'Verve Retail D2C');
  seedMerchantSampleTransactions(db, 'mer_meridian_nbfc', 'usr_meridian_admin', 'Meridian FinServe NBFC');

  // 6. Demo API key metadata (only hashed prefix; never plaintext secret)
  const dummyKeyHash1 = crypto.createHash('sha256').update('demo_placeholder_verve_01').digest('hex');
  const dummyKeyHash2 = crypto.createHash('sha256').update('demo_placeholder_meridian_01').digest('hex');
  db.prepare(`
    INSERT OR IGNORE INTO api_keys (id, merchant_id, name, key_prefix, key_hash, environment, scopes_json, status, last_used_at, created_by_user_id, created_at)
    VALUES
      ('key_verve_demo_1', 'mer_verve_d2c', 'Checkout Sandbox Key', 'qp_sbx_verve01', ?, 'sandbox', '["payments:write","refunds:write"]', 'active', ?, 'usr_verve_dev', ?),
      ('key_meridian_demo_1', 'mer_meridian_nbfc', 'Collections Sandbox Key', 'qp_sbx_merid01', ?, 'sandbox', '["payments:write"]', 'active', ?, 'usr_meridian_admin', ?)
  `).run(dummyKeyHash1, hoursAgo(2), daysAgo(10), dummyKeyHash2, hoursAgo(5), daysAgo(9));

  // 7. Initial Audit Logs
  const auditCount = (db.prepare('SELECT COUNT(*) as cnt FROM audit_logs').get() as { cnt: number }).cnt;
  if (auditCount === 0) {
    db.prepare(`
      INSERT INTO audit_logs (id, actor_user_id, actor_email, actor_role, merchant_id, action, entity_type, entity_id, details_json, ip_address, created_at)
      VALUES
        ('aud_seed_1', 'usr_super_admin', 'alex.morgan@quickpay.local', 'super_admin', 'mer_verve_d2c', 'merchant.provisioned', 'merchant', 'mer_verve_d2c', '{"sandbox":true}', '127.0.0.1', ?),
        ('aud_seed_2', 'usr_verve_admin', 'ananya.sharma@ververetail.example', 'merchant_admin', 'mer_verve_d2c', 'routing_rule.created', 'routing_rule', 'rule_mer_verve_d2c_upi', '{"target":"cashfree"}', '127.0.0.1', ?),
        ('aud_seed_3', 'usr_meridian_admin', 'vikram.rao@meridianfin.example', 'merchant_admin', 'mer_meridian_nbfc', 'merchant.provisioned', 'merchant', 'mer_meridian_nbfc', '{"sandbox":true}', '127.0.0.1', ?)
    `).run(daysAgo(20), daysAgo(12), daysAgo(15));
  }
}
