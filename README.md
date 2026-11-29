# QUICKPAY — Intelligent Payments. Effortlessly.

QUICKPAY is a merchant-first payment orchestration platform built to simplify how businesses integrate, route, monitor, and reconcile digital payments across multiple payment service providers.

> **Sandbox Notice:** This release operates strictly in sandbox demonstration mode using simulated local adapters for Razorpay, PayU, Cashfree, and Stripe. No live financial transactions, external PSP API calls, or raw card processing occur.

---

## Key Capabilities

- **Public Website (`/`, `/platform`, `/solutions`, `/technology`, `/about`, `/early-access`, `/contact`)**: Product positioning, conceptual architecture, segment solutions, early-access intake, and contact inquiry persistence.
- **Merchant Console (`/console`)**: 14 operational sections covering Overview metrics & SVG trend charts, Transactions & trace inspector, Payment Providers, Payment Performance, Deterministic Routing & Rules with dry-run simulator, Refunds, Settlements, Reconciliation, Reports (CSV/JSON export), Webhooks & HMAC verification, API & Developer Settings, Team & Permissions, Business Profile, and Support.
- **Platform Admin Console (`/admin`)**: Multi-tenant oversight, merchant onboarding & status management, cross-tenant sandbox transaction monitor, user/role management, immutable audit logs, and lead intake review.
- **Security & Isolation**: `scrypt` password hashing, in-memory Bearer sessions, 5-role RBAC, strict server-side tenant isolation, rate limiting, Zod validation, SSRF-safe webhook validation, HMAC-SHA256 signature verification, and zero raw card data collection.

---

## Local Setup

1. **Prerequisites**: Node.js `v22+` (uses built-in `node:sqlite`).
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Configure environment** (optional — works out-of-the-box in sandbox mode):
   Copy `.env.example` to `.env` if overriding `PORT`, `DATABASE_PATH`, or `PLATFORM_ADMIN_PASSCODE`.
4. **Start development server** (Express API + Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```
5. **Run verification checks**:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Documentation Index

- [Architecture & Security Model](docs/ARCHITECTURE.md)
- [Relational Database Schema](docs/DATABASE.md)
- [REST API Reference](docs/API.md)
- [Sandbox Testing & Deployment Guide](docs/SANDBOX_AND_DEPLOYMENT.md)
