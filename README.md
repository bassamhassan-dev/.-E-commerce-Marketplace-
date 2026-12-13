# Dokkan

A multi-vendor marketplace for Egypt. Each seller runs their own store with their own products and
orders, a buyer can order from several stores in one checkout, and payment is cash on delivery. An
admin runs the platform. The interface is Arabic and English with an RTL layout, and prices are in
EGP.

**Status:** portfolio build, not in production use with real customers. A demo runs at
https://dokkan-cqum.onrender.com on a free instance that sleeps when idle, so the first visit can
take a minute.
**Contact:** Bassam Hassan, bassamhassan.dev@gmail.com

## What it does

- **Storefront.** A three-level category tree, product pages with variants, Arabic-aware search,
  wishlist, cart, offers and discounts, and a home page an admin can edit.
- **Checkout and orders.** One transaction writes the stock movements, a parent order, one order per
  store and one shipment per store. The `Idempotency-Key` header is required. Orders follow a
  cash-on-delivery lifecycle from confirmation to collection, with returns and an append-only
  status history.
- **Money.** A commission rate per seller, frozen onto the order at checkout, and a double-entry
  append-only ledger for sales, collections, remittances and returns. Admin period reconciliation is
  computed from the ledger entries.
- **Seller dashboard.** Products and variants, stock, orders, returns, shipping rates for the 27
  governorates, payout account, bulk import from Excel, and AI-assisted product descriptions.
- **Admin dashboard.** Seller approvals, catalogue moderation, users and permissions, orders,
  reconciliation, coupons, and the storefront content.
- **Chat and notifications.** Buyer to seller chat and order notifications over Socket.IO, with
  email for order events.
- **API document.** An OpenAPI document generated from the routers, served with Swagger UI at
  `/api/v1/docs`.

## Stack

Node 22 and Express 5, MongoDB with Mongoose and transactions, Zod for input validation, pino for
logs, JWT with a rotating refresh cookie, React 19 with Vite and Tailwind, TanStack Query,
Socket.IO, Upstash Redis as a read cache, and Cloudinary for signed image uploads. Tests use Vitest,
supertest and mongodb-memory-server; Playwright covers a few flows.

## Run it

Requires Node 22 or later and MongoDB 7 running as a replica set. Atlas is one by default; locally
start `mongod --replSet rs0` and run `rs.initiate()` once.

```bash
git clone https://github.com/bassamhassan-dev/.-E-commerce-Marketplace-.git
cd .-E-commerce-Marketplace-
npm install
cd server
cp .env.example .env
npm run seed
npm run dev
```

The API listens on port 4000 under `/api/v1`. `server/.env` needs `MONGODB_URI`,
`JWT_ACCESS_SECRET` and `PAYOUT_ENCRYPTION_KEY`; everything else has a working default. Google
sign-in, Cloudinary and the cache stay off until their keys are set.

The client runs in a second terminal from the repo root:

```bash
npm run dev:client
```

It listens on port 5173.

```bash
npm test
npm run lint
```

The seed writes demo sellers, stores and products, and it is safe to run twice: a second run stops
with `Already seeded`.

## Documentation

- [Design notes](docs/design-notes.md): the decisions that cost something, and what each one cost.
- [Known limits](docs/known-limits.md): what is deliberately not built.
