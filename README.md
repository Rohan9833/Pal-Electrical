# Pal Electrical Plumbing and Hardware — Online Store

Complete MERN online store for **Pal Electrical Plumbing and Hardware** (Andheri East, Mumbai),
built from the 73-point plan in [`docs/PROJECT-PLAN.md`](docs/PROJECT-PLAN.md).

Customers browse electrical / plumbing / hardware products, add to cart and place an order
with **no online payment** — the shop calls them to decide payment + delivery fee.
Same-day delivery focus: Andheri East/West, Jogeshwari, Vile Parle, Powai, Marol, Sakinaka.
Orders from anywhere else are accepted silently as low-priority **Requests**.

- Shop: Baul Pal's Chawl, Mahakali Caves Rd, opposite Model Town, MMRDA Colony,
  Jogeshwari East / Andheri East, Mumbai 400093
- Hours: Open daily 8:30 AM – 10:00 PM
- Call / WhatsApp: 9833247309, 8104457588

## Tech stack

- **Client:** Vite + React + React Router, Leaflet/OpenStreetMap (checkout map pin), PWA
- **Server:** Node.js + Express + Mongoose (MongoDB), JWT auth, bcrypt password hashing
- **Hosting plan:** Vercel (client and server as separate projects) + MongoDB Atlas

## Project structure

```
client/     Vite + React frontend (customer store + admin panel)
server/     Express API (see backend structure below)
docs/       PROJECT-PLAN.md — complete chat + all 73 points
templates/  products-template.csv — bulk import template
package.json  root scripts
```

### Backend structure (`server/`)

```
server.js       entry point only (starts app.js; Vercel builds this file)
app.js          Express app: CORS, JSON, rate limit, DB-wait, routes, 404
config/         env.js (env vars), db.js (MongoDB connect + wait)
middleware/     auth.js (JWT + admin guard), error.js, upload.js (multer)
models/         User, Category, Brand, Product, Banner, Order, Rating, Bill, Image
controllers/    auth, product, category, order, admin, banner, rating, bill, upload
routes/         one router per area, mounted under /api by routes/index.js
utils/          helpers.js (pagination, slug, fuzzy search, cards), crud.js
uploads/        local-only folder — it CANNOT be used on Vercel (read-only
                filesystem, the old EROFS error). Photo storage is both-ways:
                Cloudinary is primary (when its env keys are set); if a
                Cloudinary upload fails for any reason (free-plan limit
                reached, account disabled, network, bad keys) the photo
                automatically falls back to MongoDB (served from
                /api/images/:id), so photo upload succeeds either way.
                Banner videos go direct browser -> Cloudinary only (too big
                for MongoDB/Vercel); if that fails, paste a video URL.
seed.js         dummy data seeder (npm run seed)
```

## Run locally

Prerequisites: Node.js 18+, MongoDB running locally (or a MongoDB Atlas URI).

```powershell
npm run install-all
```

Copy the env examples and fill values:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Set at least `MONGO_URI` and `JWT_SECRET` in `server/.env`, then seed dummy data
(categories, subcategories, brands, 12 products with variants, sample banner, admin user):

```powershell
npm run seed
npm run dev
```

- Website: http://localhost:5173
- API: http://localhost:5000/api/health

### Seed admin login (CHANGE-ME)

- Mobile: `9999999999` (or `ADMIN_MOBILE` from `server/.env`)
- Password: `admin123` (or `ADMIN_PASSWORD` from `server/.env`)

**Change this password immediately after first login** (Admin → login → Account → new password,
or re-seed with your own `ADMIN_MOBILE` / `ADMIN_PASSWORD`). Never use the dummy login in production.

Other root scripts: `npm run client`, `npm run server`, `npm run build`.

## Environment variables

### server/.env

| Variable | Required | Notes |
|---|---|---|
| `PORT` | No | Default 5000 |
| `MONGO_URI` | Yes | Local MongoDB or Atlas connection string |
| `JWT_SECRET` | Yes | Long random secret |
| `CLIENT_URL` | Production | Comma-separated allowed frontend origins |
| `GOOGLE_CLIENT_ID` | Optional | Enables Google login (same value as client) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Optional (free plan enough) | Photos + banner videos go to Cloudinary; banner videos upload directly from the browser with a server signature. If empty, photos save in MongoDB and banner video upload asks for a pasted video URL. In production add these in Vercel → `pal-electrical-api` → Settings → Environment Variables, then redeploy |
| `ADMIN_MOBILE` / `ADMIN_PASSWORD` | Seed only | Dummy admin created by `npm run seed` |

### client/.env

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | Production | API base URL, e.g. `https://pal-electrical-api.vercel.app`. Empty in local dev (Vite proxy) |
| `VITE_GOOGLE_CLIENT_ID` | Optional | Google login button is hidden if empty |

## Features

### Customer side
- Meesho-style simple homepage: hamburger menu, logo (inline SVG: circle + inner border
  circle + P + outline lightning), search, cart icon with count badge. No bottom bar,
  nothing sticky at the bottom. Mixed product feed, 2 products per row on mobile.
- Small language line below header at startup (English / हिन्दी / मराठी), disappears after
  selection; whole page auto-translates (Google Translate), brand names/specs stay untranslated.
  Language can be changed again from the hamburger menu.
- Optional multiple homepage banners (image/video, start/end schedule + manual end);
  click opens a detail page with admin-set title + paragraph (e.g. Diwali scheme).
- Categories Electricals / Plumbing / Hardware + subcategories; brands shown, filterable,
  and brand works as a variant with its own price.
- Dynamic variant fields per product (bulb: Watt; pipe: Size + Material; etc.).
  Every variant has its own price, optional MRP struck-through, and its own searchable card.
- Flipkart-style product page: product on top, variant small cards below; click changes variant.
  Multiple photos per product.
- Search with suggestions, voice search (Web Speech API), fuzzy typo-tolerant results, debounce.
  Small Filter/Sort button (price/brand/category, price low-high/high-low) that doesn't block the view.
- Cart saved across visits, no maximum quantity, no wishlist.
- Checkout: name, mobile, address, area, pincode + "Use my current location" permission popup
  + movable Leaflet map pin. No alternate number/note. Guest checkout allowed.
- Optional login: Google (env-configured) or mobile + password (bcrypt hashed, no OTP).
  Account page: saved addresses, past orders, edit details.
- Order placed: confirmation + shop number to call for status (no tracking page) +
  free "Send order on WhatsApp" button (wa.me prefilled message).
- Priority logic: Andheri East/West, Jogeshwari, Vile Parle, Powai, Marol, Sakinaka =
  priority order with admin alert; anywhere else = silent low-priority request.
- Ratings on a separate page linked only from the footer bottom (stars + optional comment,
  see others' ratings, never prompted). Services/repair = just call the shop number.
- PWA (manifest + service worker, Add to Home Screen), SEO meta/OG tags, robots.txt,
  sitemap.xml, semantic product URLs (`/product/<slug>`). One fixed navy + yellow theme.

### Admin side (only Rohan, multiple devices)
- Compact dashboard: New Orders / Pending / Requests / Today's Sales + latest orders + quick buttons.
- Repeating order alert sound until **Acknowledge**; acknowledge syncs across all devices
  (polling + acknowledge endpoint, WebAudio beep, no audio file).
- Orders: customer number/address/map pin/products; only **Delivered / Cancelled** buttons;
  delivered orders auto-save price + products for sales. Requests auto-delete after 15 days.
- Products: add one item at a time (brand is free text); use "Variant of" to attach an item as a variant of an existing product; edit per variant; hide/show/featured/duplicate, admin search,
  bulk price change %, bulk CSV import (template in `templates/products-template.csv` —
  fill it in Excel and save as CSV; one row per variant, `variantAttributes` like `Watt=9W;Brand=Philips`,
  multiple image URLs separated by `|`).
- Photo upload (camera or gallery) with client-side compression, full photo kept
  (no crop); Cloudinary primary with automatic MongoDB fallback if Cloudinary
  fails (e.g. free limit reached) — response says `storage: cloudinary|mongodb`.
  Banner videos upload directly from the browser to Cloudinary (signed), or
  paste a video URL. Image URLs can also be pasted directly.
- **Variants (Admin > Variants):** select a product (search, 10 at a time) and
  add unlimited variants one after another. Each variant can differ fully —
  name, brand, price/MRP, colour/details, description, photos (link or library
  name), featured/hidden. Customers see all visible variants on the product
  page and switch between them. Add Product form has no Variant Name box
  (auto-made from details + brand); the name field is in Variants tab / edit.
- Product lists never fetch all at once: customer home/category/search and
  Admin > Products load 10 at a time with scroll loading; product selectors
  (Variant of, Variants, Bills picker) search server-side with a small limit.
- **Image Library (Admin > Images):** upload many photos at once, give each a
  name (e.g. `philips-bulb-9w`). In Add Product's photo link box, type either
  a full image link OR that name — the system finds the image by name.
  Same name can be reused in many products. Bulk CSV `images` column also
  accepts names (separate multiple with `|`). Deleting a library name does
  not break products already using the photo.
- Categories/subcategories CRUD; banners CRUD with schedule/manual end/detail content.
- Customers: **Login as Customer** (impersonation, clearly bannered, exit back to admin),
  password reset, edit details.
- Sales report page: day / date-to-date / month / year / all filters + top products.
- Ratings moderation (delete bad comments). Language line on admin side too.
- No inventory/stock anywhere. No order export/print. No per-number order limit.

## Deployment notes (Vercel + Atlas) — not deployed yet

1. Create a MongoDB Atlas cluster, allow network access, copy the connection string.
2. **Server project on Vercel:** root directory `server`, set env vars
   (`MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` = frontend URL, optional Google/Cloudinary).
   `server/vercel.json` routes everything to `server.js`.
3. **Client project on Vercel:** root directory `client`, framework Vite,
   set `VITE_API_URL` = server project URL and optional `VITE_GOOGLE_CLIENT_ID`.
   `client/vercel.json` provides the SPA fallback.
4. Run the seed once against Atlas (locally with Atlas `MONGO_URI` in `server/.env`):
   `npm run seed`, then change the admin password.
5. Optional: create a free Cloudinary account and add `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` to the Vercel backend project
   (`pal-electrical-api`) env vars, then redeploy — enables Cloudinary photos and
   direct banner-video uploads. Without it, photos stay in MongoDB.
6. Update `client/public/sitemap.xml` with the final domain.
7. Google login: create an OAuth Web Client ID in Google Cloud Console and add your
   domain(s) to Authorized JavaScript origins.

## Decisions made for pending items

- **Colour theme:** clean electrical navy (`#0b2a4a`) + yellow (`#ffc400`), one fixed theme.
- **Logo:** inline SVG drawn in code per Rohan's description (no binary images in repo).
- **Bulk upload:** CSV (Excel template saved as CSV) parsed in the browser, posted to the API.
- **Dummy images:** placehold.co URLs in seed data — replace with real product photos.
- **Domain:** pending; sitemap uses a placeholder domain.

## Still pending (Rohan)

- Final domain name
- Colour + logo approval
- Real subcategory/brand lists and real product data/photos (~1000 products)
- Google OAuth client ID, Cloudinary account, Atlas + Vercel setup
- Paid automatic WhatsApp API alerts (optional, later — free panel alert + WhatsApp button for now)
