# Checklitz Printing & Party Needs

Storefront and admin console for Checklitz Printing & Party Needs — featuring the 2027 New Year graphic shirt collection, cart/checkout with PH payment methods, order tracking, and a server-verified admin dashboard.

Built with plain HTML, CSS, and native ES modules. No runtime dependencies, no bundler, no build step required to run locally.

## Quick start

Requires Node.js 20+.

```bash
npm run dev      # local server at http://localhost:3000 (static + /api functions)
npm test         # unit tests for storefront logic
npm run build    # copy static site into dist/
npm run preview  # serve built dist/ with /api functions
```

## Environment

Copy `.env.example` to `.env.local` (or set variables in the Vercel project) for local admin login:

- `ADMIN_EMAIL` — admin sign-in email
- `ADMIN_PASSWORD` — admin sign-in password (required for admin access)
- `ADMIN_SESSION_SECRET` — HMAC secret for session tokens (optional; derived from password when omitted)

Admin credentials in `vercel.json` should be rotated before public launch.

## Project structure

```
index.html               Single-page shell; hash-based routing
css/styles.css           Full storefront + admin stylesheet (light/dark themes)
js/main.js               App entry: routing, state, cart/order persistence, overlays
js/data.js               Products, t-shirt colors, business info, services, provinces, sizes
js/store.js              Cart totals, filtering/sorting, form validation
js/catalog.js            Product overrides + custom designs (localStorage)
js/api.js                Client helpers for /api routes
js/dom.js                DOM, escaping, reveal, image fallback helpers
js/icons.js              Inline SVG icon set
js/components/           Navbar, footer, product card, cart drawer, quick view, size guide
js/views/                Home, shop, collection, product, checkout, about, contact, admin
api/orders.js            POST /api/orders — validates and records orders
api/admin/auth.js        POST /api/admin/auth — login / status / logout
api/admin/orders.js      GET/POST /api/admin/orders — list and update order status
api/admin/products.js    GET/PUT/POST /api/admin/products — overrides and new designs
api/_lib/                Shared auth and file-store helpers (not routed)
assets/images/           Product and brand imagery
scripts/build.mjs        Copies static files to dist/
scripts/dev-server.mjs   Zero-dependency static + API dev server
tests/store.test.js      Node test runner suite
```

## Routes

- `#/` — home
- `#/shop` — catalog with filters/search/sort
- `#/collection-2027` — 2027 capsule
- `#/product/<id>` — product detail (optional `?color=white` or `?color=aqua-splash`)
- `#/checkout` — cart checkout and confirmation
- `#/about`, `#/contact`
- `#/admin` — admin console (link in footer copyright)

## Notes

- API routes persist orders/overrides/designs under `/tmp/checklitz`. On Vercel this storage is per-instance and ephemeral; swap `api/_lib/store.js` for a durable store (Vercel KV, Postgres, etc.) for production order management.
- Cart, orders, theme, product overrides, and custom designs are cached in `localStorage`; admin writes sync to the API when a session is active.
- Every catalog shirt comes in Royal Cobalt Blue, White, and Aqua Splash. Color mockups live in `assets/images/` as `*-white.webp` and `*-aqua.webp` alongside the blue source PNGs. Cart lines, orders, and receipts track the selected color; custom admin designs use a single color.
- The home hero cycles featured designs every 4.5 seconds and rotates the shirt color (Royal Cobalt Blue → White → Aqua Splash) every 45 seconds. Pausing the hero reel or picking a thumbnail stops both cycles.
- Payments are logged for manual verification (GCash, Maya, Land Bank transfer, or COD). No live payment gateway is charged.
