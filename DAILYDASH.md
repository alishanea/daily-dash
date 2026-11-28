# DailyDash: project overview

This file explains what DailyDash is, what we want it to achieve, what has been built so far, the technology it uses, and what comes next.

---

## 1. What is DailyDash?

DailyDash is a local, app-style online shop. Customers in Kelakam (Kerala) order groceries and food from nearby partner shops and get them delivered to their door.

It works like quick-commerce apps such as Blinkit, but at town level, with local shops as partners:

- **Customers** browse, add to cart, sign in, choose a saved delivery address and check out from their phone.
- **Merchant partners** sell through DailyDash without building their own website.
- **DailyDash** runs the storefront, takes the orders and coordinates delivery.

### Current partner shops

| Shop | What it sells on DailyDash |
|---|---|
| **Day2Day Supermarket** | Groceries and household items: rice, oils, spices, dairy, snacks, cleaning, personal care and more. No meat and no cooked food. |
| **Maakku's Grillex** | Cooked food from its real menu (46 items with sizes): grills, burgers, shawarma, rolls, fried chicken, drinks and more. |

---

## 2. Objectives

1. **Make local shopping as easy as the big apps.** It should be fast, mobile-first and take only a few taps from browsing to checkout.
2. **Give local shops a digital storefront**, with no tech cost or effort on their side.
3. **Build customer trust**: a clean, premium design, clear prices, and saved accounts and addresses.
4. **Make delivery accurate**: every address carries an exact map pin, so riders reach the right house.
5. **Grow step by step**: start with two partners in one town, then add more shops, categories and towns.
6. **Look ready for investors and partners**: a professional product we can demo, plus a partner introduction document.

---

## 3. Two builds: why there are two

| | **A. Live customer website (ProStack)** | **B. Full platform MVP (Next.js)** |
|---|---|---|
| Purpose | What customers use **today** | The **future** in-house platform (PRD v1.0) |
| Where | Hosted on ProStack (`alishan.2-24-130-10.sslip.io`) | Runs locally (`npm run dev`) |
| Code in this repo | Removed (DailyDash now runs on its own code) | `src/`, `public/`, `assets/` |
| Status | Live, in use | Working prototype, not deployed |

**A** got us live quickly on a hosted commerce platform. **B** is the long-term platform with our own merchant, rider and admin tools (see section 6).

---

## 4. The live website (ProStack): what has been done

### 4.1 Store setup
- Removed all of the old sample content, products, images and collections. Started clean.
- Created the two shops as sellers and collections: Day2Day Supermarket and Maakku's Grillex.
- Added grocery products in proper categories, and the full Maakku's Grillex menu (46 items with size options).
- Gave every category and product a good-quality photo.
- Took out all delivery-charge and location-restriction wording. The site is presented as a general online store.

### 4.2 Design: premium, app-like
- **Brand colour:** premium deep green `#0E6B3B`. We tried yellow/blue and black/white; green was chosen.
- **Home page (hero):**
  - fits exactly one screen, with no store names on the home page;
  - two big entry tiles, **Groceries** and **Food**;
  - top-selling products;
  - categories split into Groceries and Food.
- **Offers bar** at the top for sales and offer messages.
- **Short About and Contact pages**: three lines, describing the shops as merchant partners.
- **Product cards and cart** styled like Blinkit: compact cards, an "Add" button and a clean cart summary.

### 4.3 Mobile "web app" experience
Most customers use a phone, so the site behaves like an app:
- **Bottom tab bar:** Home, Categories, Search, Cart (with item count) and Account.
- **Tidier small screens:** header clutter and breadcrumbs hidden, smaller headings, sticky buttons placed above the tab bar.
- **Installable app (PWA):** customers can add it to their home screen as **"DailyDash"**, with the green theme colour.

### 4.4 Checkout flow, Blinkit style
1. The customer adds items to the cart and taps **Check out**.
2. **Login gate:** a customer who isn't signed in sees "Log in / Create account". After signing in, they come back to the same step.
3. **Sign-up asks for a mobile number** (+91, 10 digits, required). Email is used for receipts and sign-in.
4. **Select delivery address** page (`/pages/delivery-address`):
   - lists the customer's **saved addresses**;
   - **+ Add a new address** opens a bottom sheet with:
     - an **OpenStreetMap map with a centre pin**;
     - **"Use my current location"**;
     - **place search**, limited to India;
     - fields filled in automatically: area, city, PIN code and state;
     - an address type: Home, Work or Other;
   - every address keeps the **exact map pin plus a Google Maps link** for the rider;
   - addresses are saved to the customer's account, so they only enter them once.
5. **Deliver here →** makes the chosen address the default and opens checkout with it already filled in.
6. On the payment page the customer picks a payment method and places the order. Cash on delivery is available today.

### 4.5 Bugs fixed along the way
- **A fake cart:** an old script kept the cart in browser storage. The site now uses the real store cart.
- **Small fixes:** a broken cart icon, a typo in the collections code, wrong offer counts, and spacing and padding problems.
- **Saved addresses that seemed not to save:** they were saving, but the page couldn't read them. The list now loads from the account.
- **"Deliver here" not switching address:** the address data was being cut off, and a stale form was rejected. Fixed and tested.
- **Phone numbers losing a digit:** numbers starting with 91 lost a digit. They are now saved as `+91XXXXXXXXXX`.

### 4.6 Known limits of the ProStack setup
- **No phone/OTP sign-in.** ProStack supports only email, Google or Apple sign-in. We collect the phone number at sign-up instead.
- **Login gate can be skipped:** typing `/checkout` directly bypasses it.
- **Tax line:** checkout shows "IGST 18%". This needs an accountant to check.
- **Cash on delivery text** reads "cash or card"; this wording comes from the platform.
- **Online payment** (UPI, cards) is not switched on yet. See section 7.

---

## 5. Tech stack used

### Live website
| Part | Technology |
|---|---|
| Commerce platform | **ProStack**: hosted store, products, cart, customer accounts, checkout and orders |
| Theme | **Liquid** templates (Shopify-style), HTML, CSS and vanilla JavaScript |
| Maps | **Leaflet 1.9.4** with **OpenStreetMap** tiles |
| Geocoding | **Nominatim** (OpenStreetMap) for address search and reverse lookup, limited to India |
| App install | ProStack mobile/PWA settings (web app manifest) |
| Store APIs used | `/cart.js`, `/cart/add.js`, `/cart/update.js`, `/account/addresses` |

### Platform MVP
| Part | Technology |
|---|---|
| Framework | **Next.js 15** (App Router) with **React** and **TypeScript** |
| Styling | **Tailwind CSS** |
| Data (prototype) | JSON file store (`data/db.json`), seeded from `src/lib/seed.ts` |
| Auth | **Mobile OTP**, HMAC-signed httpOnly session cookie, role checks on every API route |
| Integrations | ERP/POS adapter layer (`src/lib/integrations/`): sync, retries, dead-letter queue, signed webhooks |
| Business logic | Order state machine, pricing (distance slabs, platform fee, capped surge) and serviceability |

### Tools
- **Git and GitHub** (`alishanea/daily-dash`) for version control.
- **Claude Docs**: partner introduction document for merchants.

---

## 6. The full platform MVP (Next.js): what it contains

Built from **PRD v1.0** as the long-term in-house system. It has four portals that share one backend:

| Portal | URL | Who uses it |
|---|---|---|
| Customer website | `/` | Customers: browse shops, cart, OTP login, addresses, orders, tracking |
| Merchant dashboard | `/merchant` | Shops: accept or reject orders, mark them ready, manage the catalogue |
| Rider app (PWA) | `/rider` | Delivery riders: assigned deliveries, pickup and drop status |
| Admin / dispatch | `/admin` | DailyDash team: dispatch, merchants, riders, audit, reports, CSV export |

To run it: `npm install`, then `npm run dev`, then open http://localhost:3000. The demo logins are listed in `README.md`.

---

## 7. What we need next

### Short term (live site)
1. **Online payments:** switch on a payment provider in ProStack (for example Razorpay, Cashfree or PhonePe PG) for UPI and cards. This needs merchant KYC and a bank account.
2. **Phone OTP login:** ask ProStack whether it can add an SMS/WhatsApp OTP sign-in. Otherwise this moves to the in-house platform.
3. **Close the checkout bypass**, so typing `/checkout` without signing in goes to the address page first.
4. **Tax review:** have a CA confirm GST treatment for groceries vs. restaurant food (5% for restaurant food, product-specific rates for groceries).
5. **Clean up duplicate test addresses** on our own account.
6. **Real product photos and prices** from the partner shops, kept up to date.
7. **Order notifications** to the shops (WhatsApp or SMS) when an order comes in.

### Medium term (move to the in-house platform)
| Need | Suggested choice |
|---|---|
| Database | **PostgreSQL / Supabase** with row-level security (replaces the JSON file) |
| SMS / WhatsApp OTP | MSG91, Gupshup or Twilio |
| Payments | Razorpay or Cashfree (UPI, cards, wallets, refunds) |
| Maps, routing and distance pricing | Google Maps Platform, or Ola Maps / MapmyIndia |
| Hosting | Vercel (web) plus a managed Postgres |
| Background jobs | A durable queue (for example Inngest, or a Supabase cron/queue) for retries and order expiry |
| Notifications | Firebase Cloud Messaging (push), WhatsApp Business API |
| Shop systems | Real ERP/POS adapters (Day2Day's billing, the Grillex POS), with the vendor's API access and permission |
| Monitoring | Sentry (errors), uptime checks, analytics |

### Long term
- Native Android/iOS apps (or a wrapped PWA) for customers and riders.
- More partner shops and categories (bakery, pharmacy, meat and fish, electronics), then nearby towns.
- Live rider tracking, scheduled deliveries, a loyalty programme and offers.
- Merchant payouts and commission reports, with GST invoices.
- CA and legal sign-off on commission, tax, invoicing, and the cancellation and refund policies.

---

## 8. Where things are

| What | Where |
|---|---|
| Live store | https://alishan.2-24-130-10.sslip.io |
| Store admin | ProStack admin (store `alishan`); the theme is edited in Website → Themes → Code |
| Website source | `src/` in this repo. The old ProStack theme copy was removed; it is still in the git history (commit 1e64429). |
| Platform MVP source | `src/` in this repo |
| Partner introduction doc | https://claude.ai/artifact/7PQCB11gP1vQV7r887RzPA |
| Repository | https://github.com/alishanea/daily-dash |

---

## 9. Timeline so far

1. **PRD v1.0:** built the Next.js MVP with the customer, merchant, rider and admin portals.
2. **PRD v2:** moved to ProStack for the live customer site; set up the two shops.
3. **Clean start:** removed old content; added products, categories and photos.
4. **Design passes:** a Blinkit-style layout, the premium green palette, offers bar, About and Contact pages.
5. **Maakku's Grillex menu:** the full 46-item menu added to Food.
6. **Investor-ready home page:** one-screen hero with Groceries and Food, and categories split correctly.
7. **App experience:** bottom tab bar, phone layout, installable "DailyDash" app.
8. **Partner document:** introduction doc for merchant partners.
9. **Checkout flow:** login gate, phone number at sign-up, map-based saved addresses, "Deliver here", checkout.
10. **Fixes and testing:** address saving and selection, phone format; tested end to end without placing an order.
11. **Code saved to GitHub:** the MVP and the live theme pushed to `alishanea/daily-dash`.
