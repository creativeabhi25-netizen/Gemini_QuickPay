import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Building2,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Users,
} from 'lucide-react';
import { ApiError, apiClient } from '../../lib/api.ts';
import {
  formatDateTime,
  formatMinorCurrency,
  formatProviderName,
  formatRoleLabel,
} from '../../lib/format.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  AuditLogRecord,
  MerchantSummary,
  OnboardingStatus,
  TransactionRecord,
} from '../../shared/types.ts';
import {
  ErrorState,
  FeedbackBanner,
  LoadingState,
  ModalPanel,
  StatusText,
} from '../../components/ui/Primitives.tsx';

type AdminTab = 'overview' | 'merchants' | 'transactions' | 'users' | 'audit' | 'leads';

export function AdminConsoleView({
  onNavigate,
  onInspectMerchant,
}: {
  onNavigate: (path: string) => void;
  onInspectMerchant: (merchantId: string, merchantName: string) => void;
}) {
  const { user, token, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [overview, setOverview] = useState<{
    merchants: Record<string, number>;
    transactions: Record<string, number>;
    providerSummary: Array<{
      provider_code: string;
      txn_count: number;
      succeeded_count: number;
      volume_minor: number;
    }>;
  } | null>(null);
  const [merchants, setMerchants] = useState<MerchantSummary[]>([]);
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  const [users, setUsers] = useState<
    Array<{
      id: string;
      email: string;
      fullName: string;
      status: string;
      isPlatformAdmin: boolean;
      roleCode: string;
      merchantName: string | null;
      createdAt: string;
    }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [leads, setLeads] = useState<{
    requests: Array<Record<string, string>>;
    inquiries: Array<Record<string, string>>;
  }>({ requests: [], inquiries: [] });

  const [showOnboard, setShowOnboard] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [businessType, setBusinessType] = useState('D2C Brand & E-Commerce');
  const [supportEmail, setSupportEmail] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, mer, tx, us, aud, ld] = await Promise.all([
        apiClient.get<NonNullable<typeof overview>>('/api/admin/overview', token),
        apiClient.get<{ merchants: MerchantSummary[] }>('/api/admin/merchants', token),
        apiClient.get<{ transactions: TransactionRecord[] }>('/api/admin/transactions', token),
        apiClient.get<{ users: typeof users }>('/api/admin/users', token),
        apiClient.get<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs', token),
        apiClient.get<typeof leads>('/api/admin/early-access', token),
      ]);
      setOverview(ov);
      setMerchants(mer.merchants);
      setTxns(tx.transactions);
      setUsers(us.users);
      setAuditLogs(aud.logs);
      setLeads(ld);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || !user.isPlatformAdmin) {
    return (
      <div className="max-w-lg mx-auto p-10">
        <ErrorState
          message="Platform Administrator credentials are required to access this console."
          onRetry={() => onNavigate('/login')}
        />
      </div>
    );
  }

  const updateMerchantStatus = async (id: string, onboardingStatus: OnboardingStatus) => {
    try {
      await apiClient.patch(`/api/admin/merchants/${id}`, { onboardingStatus }, token);
      setFeedback(`Updated merchant status to ${onboardingStatus}.`);
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update merchant.');
    }
  };

  const toggleUserStatus = async (id: string, status: 'active' | 'disabled') => {
    try {
      await apiClient.patch(`/api/admin/users/${id}`, { status }, token);
      setFeedback(`Updated user account status to ${status}.`);
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update user.');
    }
  };

  const onboardMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post(
        '/api/admin/merchants',
        { organisationName: orgName, merchantName, businessType, supportEmail },
        token
      );
      setShowOnboard(false);
      setOrgName('');
      setMerchantName('');
      setSupportEmail('');
      setFeedback('Onboarded new merchant sandbox tenant.');
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Onboarding failed.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'merchants', label: 'Merchants & Onboarding', icon: Building2 },
    { id: 'transactions', label: 'Sandbox Transactions', icon: ArrowLeftRight },
    { id: 'users', label: 'Users & Roles', icon: Users },
    { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
    { id: 'leads', label: 'Early Access & Inquiries', icon: Inbox },
  ];

  return (
    <div className="min-h-screen flex bg-[#F9F8F4] text-[#171B18]">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#121513] text-[#F9F8F4] sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-[#F9F8F4]/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-base font-bold tracking-tight"
          >
            QUICKPAY
          </button>
          <span className="font-mono text-[11px] text-[#C8F550]">ADMIN</span>
        </div>

        <div className="px-5 py-4 border-b border-[#F9F8F4]/10 text-xs">
          <p className="font-medium truncate">{user.fullName}</p>
          <p className="text-[#F9F8F4]/60 mt-0.5">{formatRoleLabel(user.roleCode)}</p>
        </div>

        <nav className="flex-1 py-3 px-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-left transition-colors ${
                  active
                    ? 'bg-[#C8F550] text-[#0F2A1E]'
                    : 'text-[#F9F8F4]/80 hover:bg-[#1E2420]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#F9F8F4]/10 space-y-1.5">
          <button
            type="button"
            onClick={() => onInspectMerchant('mer_verve_d2c', 'Verve Retail D2C (Demo)')}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium bg-[#0F2A1E] text-[#C8F550]"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Open Merchant Console</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              onNavigate('/');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#F9F8F4]/80 hover:bg-[#1E2420]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#FCFCF9] border-b border-[#E4E1D6] px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-4 overflow-x-auto">
            <span className="font-display text-sm font-semibold text-[#171B18] whitespace-nowrap">
              Platform Administration
            </span>
            <div className="flex lg:hidden items-center gap-1">
              {navItems.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setTab(n.id)}
                  className={`px-2.5 py-1 text-xs whitespace-nowrap ${
                    tab === n.id ? 'bg-[#0F2A1E] text-[#F9F8F4]' : 'text-[#5E6760]'
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOnboard(true)}
            className="px-3.5 py-2 text-xs font-semibold bg-[#0F2A1E] text-[#F9F8F4] inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Onboard Merchant</span>
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {error && <FeedbackBanner type="error" message={error} onDismiss={() => setError(null)} />}
          {feedback && (
            <FeedbackBanner type="success" message={feedback} onDismiss={() => setFeedback(null)} />
          )}

          {loading ? (
            <LoadingState label="Loading platform telemetry..." />
          ) : (
            <>
              {tab === 'overview' && overview && (
                <div className="space-y-8">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#171B18]">
                      Platform Operational Overview
                    </h1>
                    <p className="text-xs text-[#5E6760] mt-1">
                      Aggregate sandbox metrics across all onboarded merchant tenants
                    </p>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E4E1D6] bg-[#FCFCF9] divide-y lg:divide-y-0 lg:divide-x divide-[#E4E1D6]">
                    <div className="p-5">
                      <p className="text-xs text-[#5E6760]">Onboarded Merchants</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                        {overview.merchants.total_merchants}
                      </p>
                      <p className="text-xs text-[#0F2A1E] mt-1">
                        {overview.merchants.active_merchants} sandbox active
                      </p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-[#5E6760]">Platform Sandbox Volume</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                        {formatMinorCurrency(overview.transactions.total_volume_minor)}
                      </p>
                      <p className="text-xs text-[#5E6760] mt-1">Simulated demo data</p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-[#5E6760]">Total Sandbox Txns</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                        {overview.transactions.total_txns}
                      </p>
                      <p className="text-xs text-[#5E6760] mt-1">
                        {overview.transactions.succeeded_txns} succeeded ·{' '}
                        {overview.transactions.failed_txns} failed
                      </p>
                    </div>
                    <div className="p-5">
                      <p className="text-xs text-[#5E6760]">Early Access Queue</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                        {leads.requests.length}
                      </p>
                      <p className="text-xs text-[#5E6760] mt-1">
                        {leads.inquiries.length} contact inquiries
                      </p>
                    </div>
                  </div>

                  <div className="border border-[#E4E1D6] bg-[#FCFCF9] overflow-x-auto">
                    <div className="px-5 py-4 border-b border-[#E4E1D6]">
                      <h2 className="font-display text-base font-semibold">
                        Sandbox Adapter Distribution
                      </h2>
                    </div>
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E4E1D6] text-xs text-[#5E6760]">
                          <th className="py-3 px-5 font-medium">Provider Adapter</th>
                          <th className="py-3 px-5 font-medium text-right">Txns</th>
                          <th className="py-3 px-5 font-medium text-right">Succeeded</th>
                          <th className="py-3 px-5 font-medium text-right">Sandbox Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1EFE8]">
                        {overview.providerSummary.map((p) => (
                          <tr key={p.provider_code}>
                            <td className="py-3 px-5 font-medium">
                              {formatProviderName(p.provider_code)}
                            </td>
                            <td className="py-3 px-5 font-mono text-right tabular-nums">
                              {p.txn_count}
                            </td>
                            <td className="py-3 px-5 font-mono text-right tabular-nums">
                              {p.succeeded_count}
                            </td>
                            <td className="py-3 px-5 font-mono text-right tabular-nums">
                              {formatMinorCurrency(p.volume_minor)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'merchants' && (
                <div className="border border-[#E4E1D6] bg-[#FCFCF9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E1D6] text-xs text-[#5E6760]">
                        <th className="py-3 px-4 font-medium">Merchant / Code</th>
                        <th className="py-3 px-4 font-medium">Segment</th>
                        <th className="py-3 px-4 font-medium text-right">Sandbox Volume</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFE8]">
                      {merchants.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-xs text-[#171B18]">{m.name}</p>
                            <p className="font-mono text-[11px] text-[#5E6760]">{m.merchantCode}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#3A423C]">{m.businessType}</td>
                          <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                            {formatMinorCurrency(m.totalVolumeMinor ?? 0, m.settlementCurrency)} (
                            {m.txnCount ?? 0} txns)
                          </td>
                          <td className="py-3 px-4">
                            <StatusText status={m.onboardingStatus} />
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onInspectMerchant(m.id, m.name)}
                              className="text-xs font-medium text-[#0F2A1E] underline underline-offset-4"
                            >
                              Inspect Console
                            </button>
                            <select
                              value={m.onboardingStatus}
                              aria-label={`Change status for ${m.name}`}
                              onChange={(e) =>
                                updateMerchantStatus(m.id, e.target.value as OnboardingStatus)
                              }
                              className="px-2 py-1 text-xs border border-[#E4E1D6] bg-[#F9F8F4]"
                            >
                              <option value="sandbox_active">Sandbox Active</option>
                              <option value="pending_review">Pending Review</option>
                              <option value="suspended">Suspended</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'transactions' && (
                <div className="border border-[#E4E1D6] bg-[#FCFCF9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E1D6] text-xs text-[#5E6760]">
                        <th className="py-3 px-4 font-medium">Merchant</th>
                        <th className="py-3 px-4 font-medium">Order Ref</th>
                        <th className="py-3 px-4 font-medium">Provider</th>
                        <th className="py-3 px-4 font-medium text-right">Amount</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFE8]">
                      {txns.map((t) => (
                        <tr key={t.id}>
                          <td className="py-3 px-4 text-xs font-medium">{t.merchantName}</td>
                          <td className="py-3 px-4 font-mono text-xs">{t.orderRef}</td>
                          <td className="py-3 px-4 text-xs">
                            {formatProviderName(t.providerCode)}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">
                            {formatMinorCurrency(t.amountMinor, t.currency)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusText status={t.status} />
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#5E6760] tabular-nums">
                            {formatDateTime(t.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'users' && (
                <div className="border border-[#E4E1D6] bg-[#FCFCF9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E1D6] text-xs text-[#5E6760]">
                        <th className="py-3 px-4 font-medium">User</th>
                        <th className="py-3 px-4 font-medium">Email</th>
                        <th className="py-3 px-4 font-medium">Role</th>
                        <th className="py-3 px-4 font-medium">Tenant</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        {user.roleCode === 'super_admin' && (
                          <th className="py-3 px-4 font-medium text-right">Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFE8]">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-4 text-xs font-medium">{u.fullName}</td>
                          <td className="py-3 px-4 font-mono text-xs">{u.email}</td>
                          <td className="py-3 px-4 text-xs">{formatRoleLabel(u.roleCode)}</td>
                          <td className="py-3 px-4 text-xs text-[#5E6760]">
                            {u.merchantName ?? 'Platform'}
                          </td>
                          <td className="py-3 px-4">
                            <StatusText status={u.status} />
                          </td>
                          {user.roleCode === 'super_admin' && (
                            <td className="py-3 px-4 text-right">
                              {u.id !== user.id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleUserStatus(
                                      u.id,
                                      u.status === 'disabled' ? 'active' : 'disabled'
                                    )
                                  }
                                  className="text-xs underline underline-offset-4 text-[#0F2A1E]"
                                >
                                  {u.status === 'disabled' ? 'Enable' : 'Disable'}
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'audit' && (
                <div className="border border-[#E4E1D6] bg-[#FCFCF9] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E4E1D6] text-xs text-[#5E6760]">
                        <th className="py-3 px-4 font-medium">Timestamp</th>
                        <th className="py-3 px-4 font-medium">Actor</th>
                        <th className="py-3 px-4 font-medium">Action</th>
                        <th className="py-3 px-4 font-medium">Entity</th>
                        <th className="py-3 px-4 font-medium">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFE8]">
                      {auditLogs.map((l) => (
                        <tr key={l.id}>
                          <td className="py-3 px-4 font-mono text-xs text-[#5E6760] tabular-nums">
                            {formatDateTime(l.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span className="font-mono">{l.actorEmail}</span>{' '}
                            <span className="text-[#5E6760]">({l.actorRole})</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-[#0F2A1E]">{l.action}</td>
                          <td className="py-3 px-4 font-mono text-xs">
                            {l.entityType}:{l.entityId}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#5E6760] max-w-xs truncate">
                            {l.detailsJson}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'leads' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="border border-[#E4E1D6] bg-[#FCFCF9] p-5 space-y-3">
                    <h2 className="font-display text-base font-semibold">
                      Early Access Requests ({leads.requests.length})
                    </h2>
                    <div className="divide-y divide-[#F1EFE8]">
                      {leads.requests.map((r) => (
                        <div key={r.id} className="py-3 text-xs space-y-1">
                          <p className="font-semibold text-[#171B18]">
                            {r.company_name} · {r.business_segment}
                          </p>
                          <p className="text-[#3A423C]">
                            {r.contact_name} ({r.work_email}) · {r.monthly_volume_band}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="border border-[#E4E1D6] bg-[#FCFCF9] p-5 space-y-3">
                    <h2 className="font-display text-base font-semibold">
                      Contact Inquiries ({leads.inquiries.length})
                    </h2>
                    <div className="divide-y divide-[#F1EFE8]">
                      {leads.inquiries.map((q) => (
                        <div key={q.id} className="py-3 text-xs space-y-1">
                          <p className="font-semibold text-[#171B18]">
                            {q.company_name} · {q.topic}
                          </p>
                          <p className="text-[#3A423C]">
                            {q.full_name} ({q.work_email})
                          </p>
                          <p className="text-[#5E6760]">{q.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <ModalPanel
        open={showOnboard}
        onClose={() => setShowOnboard(false)}
        title="Onboard New Merchant Sandbox"
      >
        <form onSubmit={onboardMerchant} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#3A423C] mb-1">
              Organisation Name *
            </label>
            <input
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E1D6] bg-[#F9F8F4]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A423C] mb-1">
              Merchant Workspace Name *
            </label>
            <input
              required
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E1D6] bg-[#F9F8F4]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A423C] mb-1">
              Business Segment
            </label>
            <input
              required
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E1D6] bg-[#F9F8F4]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A423C] mb-1">
              Support Email *
            </label>
            <input
              type="email"
              required
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E1D6] bg-[#F9F8F4]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowOnboard(false)}
              className="px-4 py-2 text-xs border border-[#E4E1D6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-[#0F2A1E] text-[#F9F8F4]"
            >
              Provision Merchant
            </button>
          </div>
        </form>
      </ModalPanel>
    </div>
  );
}
