# DailyDash

DailyDash is a mobile-first online shop for Kelakam, Kerala. Customers order groceries from **Day2Day Supermarket** and freshly cooked food from **Maakku's Grillex**, with delivery to the door and cash on delivery. It's built with Next.js 15 and TypeScript and runs entirely locally; it no longer depends on ProStack.

| Part | URL | Demo login (test OTP shown on screen) |
|---|---|---|
| Customer shop | `/` | any new mobile number, or 9000000006 |
| Merchant dashboard | `/merchant` | 9000000002 (Day2Day), 9000000003 (Grillex) |
| Rider app | `/rider` | 9000000004, 9000000005 |
| Admin / dispatch | `/admin` | 9000000001 |

## Run

```
npm install
npm run dev          # http://localhost:3000
```

Data is stored in `data/db.json`, created on first run from the real catalogue in `src/data/catalog.json` (65 products, 87 sizes, 18 categories). To start over, delete `data/db.json` or use **Admin → Audit & reports → Reset demo data**.

## Customer shop (matches `rebuild-spec/DAILYDASH-REBUILD-SPEC.md`)

- **Home:**
  - one-screen hero with Groceries and Food tiles;
  - category grids;
  - promo cards;
  - a "Popular groceries" rail with filter chips;
  - a "Hungry? Order a meal" rail;
  - a trust bar.
- **App-style phone layout:** bottom tab bar (Home, Categories, Search, Cart, Account), categories drawer, sticky add-to-cart and checkout bars, installable PWA.
- **Browsing:** collection pages with sort and category chips; product pages with a size picker (Quarter / Half / Full); search.
- **Cart:**
  - holds items from **both shops at once**, grouped by shop, with an order note;
  - checkout creates **one order per shop**.
- **Checkout flow (Blinkit model):**
  1. Cart → **login / sign-up with mobile OTP**.
  2. **Select delivery address:** saved addresses, or **add a new one**. The add sheet has:
     - place search (OpenStreetMap / Nominatim);
     - a map with a fixed centre pin;
     - "Use my current location";
     - area, city, PIN code and state filled in automatically.
  3. **Deliver here** → checkout (cash on delivery) → order placed → live order tracking with the delivery code.

  Checkout can't be reached without logging in.
- **Pricing:** no delivery, platform or distance fees. Prices include GST.
- **Content pages:** About (merchant partners), Contact (form), Delivery, FAQs, Privacy, Refund, Terms.

## Code layout

- `src/lib/orders.ts`: canonical order state machine (PRD §8), checkout validation, idempotent order creation, financial snapshot
- `src/lib/pricing.ts`: distance slabs, platform fee, capped surge, serviceability, operating hours
- `src/lib/integrations/`: the ERP adapter contract (`fetchCatalogue`, `fetchInventory`, `validateCart`, `createOrder`, `getOrderStatus`, `requestCancellation`), plus:
  - sandbox and CSV-fallback adapters
  - sync, retry with bounded backoff and dead-letter queue
  - signed webhook receiver (`/api/webhooks/erp/{integrationId}`, HMAC of `timestamp.body`, 5-min replay window, dedup by `eventId`)
- `src/lib/auth.ts`: mobile OTP, HMAC-signed httpOnly session, role checks on every API route
- `src/app/(shop)/*`: customer shop pages · `src/components/shop/*`: shop UI · `src/app/(ops)/*`: merchant, rider and admin portals · `src/app/api/*`: API routes
- `src/lib/catalog.ts`: live catalogue view (prices and stock from the database) · `src/app/api/checkout`: multi-shop checkout · `src/app/api/me/addresses`: saved addresses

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
