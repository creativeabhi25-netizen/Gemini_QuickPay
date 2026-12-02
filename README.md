# QuickPay — Intelligent Payments. Effortlessly.

QuickPay is a merchant-first payment gateway reseller and orchestration dashboard targeting Indian D2C merchants and enterprises (long-term planning target: ₹100 Cr monthly merchant GMV).

> **Runtime Note:** Because this Google AI Studio workspace runs an Express + Vite Node server on port `3000`, the backend uses **Vite + React + Express + TypeScript + built-in Node SQLite (`node:sqlite`)** rather than Next.js App Router + Prisma binary engines. Everything runs locally via `npm install && npm run dev` with zero paid cloud services.

> **Sandbox Notice:** Live mode is locked (`Disabled in this build`). No real money moves, and card numbers / CVV / PayU salt are never stored or exposed to the browser.

---

## Local Setup & PayU Test Credentials

1. **Get PayU Sandbox Credentials (Optional — Mock mode works without env vars)**
   - Log in to the PayU Test Dashboard (`https://test.payu.in`) and copy your **Test Merchant Key** and **Test Salt** under *Access Test Merchant Key and Salt*.

2. **Configure Environment**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `PAYU_KEY` and `PAYU_SALT` inside `.env.local` (server-side only). Default test endpoints:
   - `PAYU_BASE_URL=https://test.payu.in`
   - `APP_BASE_URL=http://localhost:3000`

3. **Install, Migrate, Seed & Start**
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Localhost Callbacks & Webhooks**
   - Browser checkout redirects (`surl` / `furl` to `http://localhost:3000/api/payu/callback/...`) work directly on localhost because PayU submits a browser POST redirect back to `APP_BASE_URL`.
   - Server-to-server PayU webhooks cannot reach `localhost` without a public tunnel. For webhook delivery testing locally, run a free tunnel such as `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000` and configure the generated URL in PayU Dashboard (`POST /api/webhooks/payu`). Without a tunnel, the `surl` callback + `verify_payment` double-check handles confirmation.

---

## Verification Scripts

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # Typecheck alias
npm test            # Vitest suite (PayU SHA-512 hash + API tests)
npm run build       # Production Vite bundle
```

---

## Build Phases

- **Phase 1 (Complete):** Design system (`240px` dark sidebar `#0B1220`, `56px` top bar, `1280px` viewport, TEST MODE / locked LIVE toggle, test balance + top-up), **Overview** (5 KPIs, 7/30d Recharts volume line chart, method mix donut, provider health, recent transactions), **Payments** (multi-filter table + row-click detail drawer with timeline & raw JSON viewer), and **168 seeded transactions**.
- **Phase 2 (Next after "continue"):** PayU Sandbox Checkout Playground (`_payment` redirect, reverse hash verification, `verify_payment`), Payment Links, Refunds (`cancel_refund_transaction`), and simulated T+0/T+1 Settlements CSV export.
- **Phase 3 (After Phase 2):** Payouts simulator (`queued` / `processing` / `processed` / `reversed`), Orchestration routing rules + outage failover toggle, Idempotent Webhooks log/replay, Developer Hash Debugger, and Merchant Settings.
