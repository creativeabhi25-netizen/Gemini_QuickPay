export type RoleCode =
  | 'super_admin'
  | 'ops_admin'
  | 'merchant_admin'
  | 'merchant_analyst'
  | 'developer';

export type ProviderCode = 'payu' | 'razorpay' | 'cashfree' | 'stripe';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';

export type PaymentIntentStatus =
  | 'created'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export type TransactionStatus =
  | 'authorized'
  | 'captured'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export type ProviderHealthStatus = 'operational' | 'degraded' | 'down';

export type RoutingPreferenceMode = 'priority' | 'cost' | 'performance';

export type OnboardingStatus = 'pending_review' | 'sandbox_active' | 'suspended';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roleCode: RoleCode;
  isPlatformAdmin: boolean;
  merchantId: string | null;
  merchantName: string | null;
  merchantCode: string | null;
  permissions: string[];
}

export interface SetupStatus {
  platformAdminClaimed: boolean;
  envPasscodeConfigured: boolean;
  sandboxAccounts: Array<{
    email: string;
    fullName: string;
    roleCode: RoleCode;
    merchantName: string | null;
    claimed: boolean;
  }>;
}

export interface RoutingCandidateTrace {
  providerCode: ProviderCode;
  displayLabel: string;
  eligible: boolean;
  reason: string;
  priorityRank: number;
  feeBps: number;
  simulatedSuccessRate: number;
  avgLatencyMs: number;
}

export interface RoutingDecisionTrace {
  selectedProvider: ProviderCode | null;
  fallbackProvider: ProviderCode | null;
  matchedRuleId: string | null;
  matchedRuleName: string;
  preferenceMode: RoutingPreferenceMode;
  fallbackUsed: boolean;
  summary: string;
  candidates: RoutingCandidateTrace[];
}

export interface PaymentProviderDefinition {
  id: string;
  code: ProviderCode;
  displayName: string;
  category: string;
  adapterStatus: string;
  supportedMethods: PaymentMethod[];
  supportedCurrencies: string[];
  baseFeeBps: number;
  description: string;
}

export interface ProviderConfiguration {
  id: string;
  merchantId: string;
  providerCode: ProviderCode;
  displayLabel: string;
  priorityRank: number;
  isEnabled: boolean;
  healthStatus: ProviderHealthStatus;
  sandboxMode: boolean;
  feeBps: number;
  avgLatencyMs: number;
  simulatedSuccessRate: number;
  updatedAt: string;
}

export interface RoutingRule {
  id: string;
  merchantId: string;
  name: string;
  priorityOrder: number;
  isActive: boolean;
  paymentMethods: PaymentMethod[];
  minAmountMinor: number;
  maxAmountMinor: number;
  targetProviderCode: ProviderCode;
  fallbackProviderCode: ProviderCode | null;
  preferenceMode: RoutingPreferenceMode;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  paymentIntentId: string;
  merchantId: string;
  merchantName?: string;
  providerCode: ProviderCode;
  paymentMethod: PaymentMethod;
  amountMinor: number;
  currency: string;
  feeMinor: number;
  netAmountMinor: number;
  status: TransactionStatus;
  providerTxnId: string;
  customerRef: string;
  orderRef: string;
  routingExplanation: string;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAttemptRecord {
  id: string;
  paymentIntentId: string;
  attemptNumber: number;
  providerCode: ProviderCode;
  status: string;
  providerRef: string;
  latencyMs: number;
  routingDecision: string;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  transactionId: string;
  merchantId: string;
  providerCode: ProviderCode;
  amountMinor: number;
  currency: string;
  reason: string;
  status: 'processing' | 'succeeded' | 'failed';
  providerRefundId: string;
  createdAt: string;
}

export interface SettlementRecord {
  id: string;
  merchantId: string;
  providerCode: ProviderCode;
  settlementRef: string;
  grossAmountMinor: number;
  feeMinor: number;
  refundDeductionMinor: number;
  netAmountMinor: number;
  currency: string;
  txnCount: number;
  status: 'scheduled' | 'processing' | 'settled';
  settlementDate: string;
  utrRef: string;
  createdAt: string;
}

export interface ReconciliationRecord {
  id: string;
  merchantId: string;
  transactionId: string;
  settlementId: string | null;
  providerCode: ProviderCode;
  expectedAmountMinor: number;
  settledAmountMinor: number;
  varianceMinor: number;
  matchStatus: 'matched' | 'variance' | 'pending' | 'disputed';
  notes: string;
  reconciledAt: string;
}

export interface WebhookEventRecord {
  id: string;
  merchantId: string;
  eventType: string;
  source: 'platform_outbound' | 'provider_inbound';
  providerCode: ProviderCode | null;
  targetUrl: string;
  payloadJson: string;
  signatureHeader: string;
  deliveryStatus: 'delivered' | 'pending' | 'failed' | 'verified';
  httpStatus: number;
  attemptCount: number;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  merchantId: string;
  name: string;
  keyPrefix: string;
  environment: 'sandbox';
  scopes: string[];
  status: 'active' | 'revoked';
  lastUsedAt: string | null;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorEmail: string;
  actorRole: string;
  merchantId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  ipAddress: string;
  createdAt: string;
}

export interface MerchantSummary {
  id: string;
  organisationId: string;
  organisationName: string;
  name: string;
  merchantCode: string;
  businessType: string;
  websiteUrl: string;
  settlementCurrency: string;
  onboardingStatus: OnboardingStatus;
  sandboxEnabled: boolean;
  supportEmail: string;
  webhookUrl: string;
  createdAt: string;
  txnCount?: number;
  totalVolumeMinor?: number;
}

export interface SupportTicketRecord {
  id: string;
  merchantId: string;
  subject: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  description: string;
  status: 'open' | 'in_review' | 'resolved';
  createdAt: string;
}
