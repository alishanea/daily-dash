# DailyDash

The MVP for hyperlocal ordering and delivery in Kelakam (PRD v1.0). It's built with Next.js 15 and TypeScript, and has four portals that share one modular backend.

| Portal | URL | Demo login (dev OTP shown on screen) |
|---|---|---|
| Customer website | `/` | 9000000006 (or any new number) |
| Merchant dashboard | `/merchant` | 9000000002 (supermarket), 9000000003 (restaurant) |
| Rider PWA | `/rider` | 9000000004, 9000000005 |
| Admin / dispatch | `/admin` | 9000000001 |

## Run

```
npm install
npm run dev          # http://localhost:3000
```

Data is stored in `data/db.json`. It's created from `src/lib/seed.ts` on first run. To start over, delete the file or use **Admin → Audit & reports → Reset demo data**.

## Code layout

- `src/lib/orders.ts`: canonical order state machine (PRD §8), checkout validation, idempotent order creation, financial snapshot
- `src/lib/pricing.ts`: distance slabs, platform fee, capped surge, serviceability, operating hours
- `src/lib/integrations/`: the ERP adapter contract (`fetchCatalogue`, `fetchInventory`, `validateCart`, `createOrder`, `getOrderStatus`, `requestCancellation`), plus:
  - sandbox and CSV-fallback adapters
  - sync, retry with bounded backoff and dead-letter queue
  - signed webhook receiver (`/api/webhooks/erp/{integrationId}`, HMAC of `timestamp.body`, 5-min replay window, dedup by `eventId`)
- `src/lib/auth.ts`: mobile OTP, HMAC-signed httpOnly session, role checks on every API route
- `src/app/api/*`: API routes. `src/app/*`: pages.

## Before going live (PRD Phase 0 and §17.2)

1. **Get ERP/POS vendor access.** For Prostack and the restaurant POS, get the API docs, sandbox and written permission. Then write a real adapter in `src/lib/integrations/adapters.ts`, with secrets read from env vars only.
2. **Move to PostgreSQL/Supabase with row-level security.** Replace `src/lib/db.ts`. Every data access already goes through it.
3. **Pick providers** for SMS OTP, payment gateway, routing/geocoding and notifications. Each one has a single hook point (see `TODO`s).
4. **Run background jobs on a durable queue.** The retry/expiry worker currently runs when merchant or admin dashboards poll.
5. **Get CA and legal sign-off** on commission, tax and invoicing, and on the cancellation and refund policies.

## Live storefront theme (`prostack-theme/`)

The customer website that is live today runs on ProStack. `prostack-theme/` is a copy of its theme (layout, sections, snippets, templates, config, locales, CSS/JS assets), exported from the ProStack code editor. Product photos and store data stay on ProStack.

Key custom files:
- `sections/hero.liquid`: home page (Groceries / Food).
- `sections/dd-delivery-address.liquid` with `templates/page.delivery-address.json`: login gate, saved addresses with map pin, "Deliver here" → checkout.
- `layout/theme.liquid`: app-style bottom tab bar and the checkout-flow script.
- `sections/main-register.liquid`: sign-up with mobile number.

Edits are made in ProStack; re-export to keep this folder in sync.
