import type { DatabaseSync } from 'node:sqlite';

interface Migration {
  version: number;
  name: string;
  up: string;
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: '001_initial_quickpay_schema',
    up: `
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        password_hash TEXT,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'pending_claim')),
        is_platform_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_platform_admin IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS organisations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        legal_name TEXT NOT NULL,
        industry TEXT NOT NULL,
        country TEXT NOT NULL DEFAULT 'IN',
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS merchants (
        id TEXT PRIMARY KEY,
        organisation_id TEXT NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        merchant_code TEXT NOT NULL UNIQUE,
        business_type TEXT NOT NULL,
        website_url TEXT NOT NULL DEFAULT '',
        settlement_currency TEXT NOT NULL DEFAULT 'INR',
        onboarding_status TEXT NOT NULL DEFAULT 'sandbox_active' CHECK (onboarding_status IN ('pending_review', 'sandbox_active', 'suspended')),
        sandbox_enabled INTEGER NOT NULL DEFAULT 1 CHECK (sandbox_enabled IN (0, 1)),
        support_email TEXT NOT NULL DEFAULT '',
        webhook_url TEXT NOT NULL DEFAULT '',
        webhook_secret TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS roles (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE CHECK (code IN ('super_admin', 'ops_admin', 'merchant_admin', 'merchant_analyst', 'developer')),
        name TEXT NOT NULL,
        scope TEXT NOT NULL CHECK (scope IN ('platform', 'merchant')),
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS permissions (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        PRIMARY KEY (role_id, permission_id)
      );

      CREATE TABLE IF NOT EXISTS merchant_users (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_code TEXT NOT NULL REFERENCES roles(code),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
        created_at TEXT NOT NULL,
        UNIQUE (merchant_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS payment_providers (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE CHECK (code IN ('payu', 'razorpay', 'cashfree', 'stripe')),
        display_name TEXT NOT NULL,
        category TEXT NOT NULL,
        adapter_status TEXT NOT NULL,
        supported_methods_json TEXT NOT NULL,
        supported_currencies_json TEXT NOT NULL,
        base_fee_bps INTEGER NOT NULL CHECK (base_fee_bps >= 0),
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS provider_configurations (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        display_label TEXT NOT NULL,
        priority_rank INTEGER NOT NULL CHECK (priority_rank >= 1),
        is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
        health_status TEXT NOT NULL DEFAULT 'operational' CHECK (health_status IN ('operational', 'degraded', 'down')),
        sandbox_mode INTEGER NOT NULL DEFAULT 1 CHECK (sandbox_mode IN (0, 1)),
        fee_bps INTEGER NOT NULL CHECK (fee_bps >= 0),
        avg_latency_ms INTEGER NOT NULL DEFAULT 220 CHECK (avg_latency_ms >= 0),
        simulated_success_rate REAL NOT NULL DEFAULT 98.5 CHECK (simulated_success_rate >= 0 AND simulated_success_rate <= 100),
        config_meta_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL,
        UNIQUE (merchant_id, provider_code)
      );

      CREATE TABLE IF NOT EXISTS routing_rules (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        priority_order INTEGER NOT NULL CHECK (priority_order >= 1),
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        payment_methods_json TEXT NOT NULL,
        min_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (min_amount_minor >= 0),
        max_amount_minor INTEGER NOT NULL DEFAULT 100000000 CHECK (max_amount_minor >= min_amount_minor),
        target_provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        fallback_provider_code TEXT REFERENCES payment_providers(code),
        preference_mode TEXT NOT NULL DEFAULT 'priority' CHECK (preference_mode IN ('priority', 'cost', 'performance')),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payment_intents (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        idempotency_key TEXT NOT NULL,
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        currency TEXT NOT NULL,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'card', 'netbanking', 'wallet')),
        customer_ref TEXT NOT NULL,
        customer_email TEXT NOT NULL DEFAULT '',
        order_ref TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('created', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded')),
        selected_provider_code TEXT REFERENCES payment_providers(code),
        routing_reason_json TEXT NOT NULL DEFAULT '{}',
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (merchant_id, idempotency_key)
      );

      CREATE TABLE IF NOT EXISTS payment_attempts (
        id TEXT PRIMARY KEY,
        payment_intent_id TEXT NOT NULL REFERENCES payment_intents(id) ON DELETE CASCADE,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        status TEXT NOT NULL CHECK (status IN ('initiated', 'succeeded', 'failed')),
        provider_ref TEXT NOT NULL,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        routing_decision TEXT NOT NULL,
        error_code TEXT,
        error_message TEXT,
        request_payload_json TEXT NOT NULL DEFAULT '{}',
        response_payload_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        payment_intent_id TEXT NOT NULL UNIQUE REFERENCES payment_intents(id) ON DELETE CASCADE,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'card', 'netbanking', 'wallet')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        currency TEXT NOT NULL,
        fee_minor INTEGER NOT NULL CHECK (fee_minor >= 0),
        net_amount_minor INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('authorized', 'captured', 'failed', 'refunded', 'partially_refunded')),
        provider_txn_id TEXT NOT NULL,
        customer_ref TEXT NOT NULL,
        order_ref TEXT NOT NULL,
        routing_explanation TEXT NOT NULL,
        is_demo_data INTEGER NOT NULL DEFAULT 0 CHECK (is_demo_data IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS refunds (
        id TEXT PRIMARY KEY,
        transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        currency TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('processing', 'succeeded', 'failed')),
        provider_refund_id TEXT NOT NULL,
        initiated_by_user_id TEXT REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settlements (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        settlement_ref TEXT NOT NULL UNIQUE,
        gross_amount_minor INTEGER NOT NULL CHECK (gross_amount_minor >= 0),
        fee_minor INTEGER NOT NULL CHECK (fee_minor >= 0),
        refund_deduction_minor INTEGER NOT NULL DEFAULT 0 CHECK (refund_deduction_minor >= 0),
        net_amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL,
        txn_count INTEGER NOT NULL CHECK (txn_count >= 0),
        status TEXT NOT NULL CHECK (status IN ('scheduled', 'processing', 'settled')),
        settlement_date TEXT NOT NULL,
        utr_ref TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reconciliation_records (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        settlement_id TEXT REFERENCES settlements(id) ON DELETE SET NULL,
        provider_code TEXT NOT NULL REFERENCES payment_providers(code),
        expected_amount_minor INTEGER NOT NULL,
        settled_amount_minor INTEGER NOT NULL,
        variance_minor INTEGER NOT NULL,
        match_status TEXT NOT NULL CHECK (match_status IN ('matched', 'variance', 'pending', 'disputed')),
        notes TEXT NOT NULL DEFAULT '',
        reconciled_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS webhook_events (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('platform_outbound', 'provider_inbound')),
        provider_code TEXT REFERENCES payment_providers(code),
        target_url TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        signature_header TEXT NOT NULL,
        delivery_status TEXT NOT NULL CHECK (delivery_status IN ('delivered', 'pending', 'failed', 'verified')),
        http_status INTEGER NOT NULL DEFAULT 200,
        attempt_count INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        delivered_at TEXT
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        environment TEXT NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox')),
        scopes_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
        last_used_at TEXT,
        created_by_user_id TEXT REFERENCES users(id),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        merchant_id TEXT REFERENCES merchants(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        details_json TEXT NOT NULL DEFAULT '{}',
        ip_address TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_code TEXT NOT NULL REFERENCES roles(code),
        merchant_id TEXT REFERENCES merchants(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS platform_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS early_access_requests (
        id TEXT PRIMARY KEY,
        company_name TEXT NOT NULL,
        contact_name TEXT NOT NULL,
        work_email TEXT NOT NULL,
        business_segment TEXT NOT NULL,
        monthly_volume_band TEXT NOT NULL,
        current_providers TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'submitted',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contact_inquiries (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        work_email TEXT NOT NULL,
        company_name TEXT NOT NULL,
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY,
        merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
        created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        subject TEXT NOT NULL,
        category TEXT NOT NULL,
        priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved')),
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_merchants_org ON merchants(organisation_id);
      CREATE INDEX IF NOT EXISTS idx_merchant_users_user ON merchant_users(user_id);
      CREATE INDEX IF NOT EXISTS idx_provider_cfg_merchant ON provider_configurations(merchant_id);
      CREATE INDEX IF NOT EXISTS idx_routing_rules_merchant ON routing_rules(merchant_id, priority_order);
      CREATE INDEX IF NOT EXISTS idx_intents_merchant_created ON payment_intents(merchant_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_attempts_intent ON payment_attempts(payment_intent_id);
      CREATE INDEX IF NOT EXISTS idx_txns_merchant_created ON transactions(merchant_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_txns_status ON transactions(merchant_id, status);
      CREATE INDEX IF NOT EXISTS idx_refunds_merchant ON refunds(merchant_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_settlements_merchant ON settlements(merchant_id, settlement_date DESC);
      CREATE INDEX IF NOT EXISTS idx_recon_merchant ON reconciliation_records(merchant_id, match_status);
      CREATE INDEX IF NOT EXISTS idx_webhooks_merchant ON webhook_events(merchant_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_apikeys_merchant ON api_keys(merchant_id, status);
      CREATE INDEX IF NOT EXISTS idx_audit_merchant_created ON audit_logs(merchant_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    `,
  },
];

export function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedStmt = db.prepare('SELECT version FROM schema_migrations WHERE version = ?');
  const insertStmt = db.prepare(
    'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
  );

  for (const migration of MIGRATIONS) {
    const existing = appliedStmt.get(migration.version) as { version: number } | undefined;
    if (!existing) {
      db.exec('BEGIN;');
      try {
        db.exec(migration.up);
        insertStmt.run(migration.version, migration.name, new Date().toISOString());
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  }
}
