import React, { useCallback, useEffect, useState } from 'react';
import {
  QuickPayShell,
  type MerchantSummary,
  type QuickPayRouteId,
} from './components/layout/QuickPayShell.tsx';
import { OverviewPage } from './pages/v1/OverviewPage.tsx';
import { PaymentsPage } from './pages/v1/PaymentsPage.tsx';
import { PhaseStubPage } from './pages/v1/PhaseStubPage.tsx';

function routeFromPathname(pathname: string): QuickPayRouteId {
  const clean = pathname.replace(/^\/+/, '').toLowerCase();
  const valid: QuickPayRouteId[] = [
    'overview',
    'payments',
    'checkout',
    'links',
    'refunds',
    'settlements',
    'payouts',
    'orchestration',
    'webhooks',
    'developers',
    'settings',
  ];
  if (!clean) return 'overview';
  if (valid.includes(clean as QuickPayRouteId)) return clean as QuickPayRouteId;
  return 'overview';
}

export default function App() {
  const [route, setRoute] = useState<QuickPayRouteId>(() =>
    routeFromPathname(window.location.pathname)
  );
  const [merchant, setMerchant] = useState<MerchantSummary | null>(null);

  const navigate = useCallback((target: QuickPayRouteId) => {
    const nextPath = target === 'overview' ? '/' : `/${target}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(routeFromPathname(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    fetch('/api/v1/merchant')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { merchant?: MerchantSummary } | null) => {
        if (json?.merchant) {
          setMerchant(json.merchant);
        }
      })
      .catch(() => {
        // Error banners handled gracefully inside active screen views
      });
  }, []);

  return (
    <QuickPayShell
      activeRoute={route}
      onNavigate={navigate}
      merchant={merchant}
      onTopupSuccess={(newBalancePaise) =>
        setMerchant((prev) =>
          prev ? { ...prev, testBalancePaise: newBalancePaise } : prev
        )
      }
    >
      {route === 'overview' && (
        <OverviewPage onViewAllPayments={() => navigate('payments')} />
      )}
      {route === 'payments' && <PaymentsPage />}
      {route === 'checkout' && (
        <PhaseStubPage
          title="Checkout Playground"
          phase="Phase 2"
          description="Pay with PayU (Test) hosted checkout redirect and response verification."
          capabilities={[
            'POST /api/payu/initiate generating SHA-512 request hash',
            'Auto-submitting hosted PayU test form (surl / furl)',
            'Constant-time reverse hash + amount/txnid verification',
            'Automatic PayU postservice verify_payment confirmation',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'links' && (
        <PhaseStubPage
          title="Payment Links"
          phase="Phase 2"
          description="Generate shareable payment links that open directly in Checkout Playground."
          capabilities={[
            'Create payment links with amount, description, and expiry',
            'One-click URL copy and real-time link status tracking',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'refunds' && (
        <PhaseStubPage
          title="Refunds"
          phase="Phase 2"
          description="Issue full or partial refunds via PayU postservice and track refund status."
          capabilities={[
            'cancel_refund_transaction integration via mihpayid',
            'Refund status check with check_action_status',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'settlements' && (
        <PhaseStubPage
          title="Settlements"
          phase="Phase 2"
          description="Simulated T+0 and T+1 settlement batches with expected vs settled amounts."
          capabilities={[
            'T+0 / T+1 settlement ledger clearly labeled as simulated',
            'Downloadable settlement CSV reports',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'payouts' && (
        <PhaseStubPage
          title="Payouts (RazorpayX-style Simulation)"
          phase="Phase 3"
          description="Manage Contacts, Fund Accounts (bank / VPA), and manual test-mode payout transitions."
          capabilities={[
            'Insufficient test balance auto-queues payouts',
            'Manual "Move to next state" control (processed / reversed)',
            'Emits payout.queued, payout.initiated, payout.processed, payout.reversed webhooks',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'orchestration' && (
        <PhaseStubPage
          title="Orchestration / Providers"
          phase="Phase 3"
          description="Rule-based payment routing and provider outage failover testing."
          capabilities={[
            'Priority routing rules by amount range, method, and merchant',
            'Simulate provider outage toggle showing automatic failover',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'webhooks' && (
        <PhaseStubPage
          title="Webhooks"
          phase="Phase 3"
          description="Idempotent webhook receiver log, signature validation, and event replay."
          capabilities={[
            'POST /api/webhooks/payu idempotent event deduplication',
            'Payload inspector, signature check indicator, and replay',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'developers' && (
        <PhaseStubPage
          title="Developers & Hash Debugger"
          phase="Phase 3"
          description="Server-side environment health checklist and PayU SHA-512 hash debugger."
          capabilities={[
            'Safe Set / Not Set status for PAYU_KEY & PAYU_SALT (no secrets leaked)',
            'Interactive server-computed request & response hash debugger',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
      {route === 'settings' && (
        <PhaseStubPage
          title="Merchant Profile & Settings"
          phase="Phase 3"
          description="Business identity, GSTIN, support email, and settlement cycle defaults."
          capabilities={[
            'Editable merchant business profile metadata',
            'Default routing & settlement preferences',
          ]}
          onBackOverview={() => navigate('overview')}
        />
      )}
    </QuickPayShell>
  );
}
