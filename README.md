# Galaxy Gaming Arcade

Website and booking system for **Galaxy Gaming Arcade** (aka *Galaxy Gamers*) —
a gaming lounge on SH 6 Ave, Butare (Huye), Rwanda, near Huye Market.
Instagram [`@galaxy_arcadians_`](https://www.instagram.com/galaxy_arcadians_) ·
WhatsApp [+250 780 989 988](https://wa.me/250780989988).

PlayStation 5, a force-feedback Forza Horizon racing rig, VR pods, billiards and
darts, plus drinks and snacks — open **24 hours every Saturday**.

The site is a plain-HTML front-end served by a small Express API. No build step,
no framework.

## Quick start

```bash
npm install
cp .env.example .env      # Firebase Admin values + DATABASE_URL (see below)
npm start                 # → http://localhost:3000
```

`npm run dev` is the same with `--watch`.

Without credentials the site still loads: the catalogue, venue hours and gallery all
work, and guests can browse. Sign-in and `/admin` need Firebase, and anything that
reads or writes bookings or reviews needs `DATABASE_URL` — without it those endpoints
answer `503`.

## What it does

**Public site** (one page, anchor navigation)

- Four floor zones, the Game Night Experience package, and a station catalogue.
- **Live venue status** — open/closed and the next opening time, computed in
  `Africa/Kigali` (CAT, UTC+2) from the weekly schedule.
- **Booking + rate calculator** — pick a package or a station, set guests, hours
  and add-ons; the total in RWF is recomputed by the server, showing the group
  discount tier and a full breakdown. Confirming generates a scannable arrival
  pass (QR) and a WhatsApp hand-off message.
- **Reviews** — seeded Google reviews plus a form that appends a new one.
- **Gallery & Events** — real venue photos from the floor zones and event nights,
  with lightweight WebP thumbnails and full-size images in the lightbox.

**Accounts**

- Sign in with **Google** or **email/password** (Firebase Auth).
- **My Bookings** lists every booking linked to the account, and lets you claim a
  booking you made as a guest by entering its `#GLX-…` reference.
- Guests can always book without an account; a signed-in visitor's new booking is
  linked to their account automatically.

**Admin** (`/admin`, allowlist only)

- Every booking in one table with a status control (pending / confirmed /
  completed / cancelled), headline stats, a status filter and CSV export.

## API

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/health` | — | service liveness |
| `GET` | `/api/status` | — | venue open/closed for `Africa/Kigali` |
| `GET` | `/api/catalog` | — | game/amenity catalogue (`?category=`) |
| `GET` | `/api/gallery` | — | gallery items (`?category=`) |
| `GET` | `/api/reviews` | — | reviews + average + Google rating |
| `POST` | `/api/reviews` | — | append a review |
| `GET` | `/api/auth/config` | — | whether the server can verify sign-ins |
| `GET` | `/api/auth/me` | user | signed-in identity + `isAdmin` |
| `POST` | `/api/bookings` | optional | create a booking (server prices it) |
| `GET` | `/api/bookings/mine` | user | bookings for this account |
| `POST` | `/api/bookings/claim` | user | link a guest booking by reference |
| `GET` | `/api/bookings/:reference` | — | public booking lookup |
| `GET` | `/api/admin/bookings` | admin | all bookings + stats (`?status=`) |
| `PATCH` | `/api/admin/bookings/:reference` | admin | set booking status |
| `GET` | `/api/admin/bookings.csv` | admin | CSV export |
| `POST` | `/api/contact` | — | logs a contact message to the server console |

"user" and "admin" mean a `Authorization: Bearer <firebase-id-token>` header.

## Pricing (RWF)

- Game Night Experience: **5,000 per guest**.
- Stations per hour: PS5 **1,500**, Forza racing rig **2,500**, VR pod **3,000**,
  billiards/darts **1,500**.
- Add-ons per guest: alcohol **1,500**, snacks **3,500**.
- Group discount: **5+ guests −2%**, **10+ −5%**, **20+ −10%**; the discount is
  rounded to the nearest 50 RWF.

Opening hours (CAT): Mon–Thu 1:00 PM–11:00 PM · Fri 12:00 PM–11:30 PM ·
**Sat 24 hours** · Sun 10:30 AM–11:30 PM.

## Configuration

Create `.env` from `.env.example` (see [AGENTS.md](AGENTS.md#environment) for the
full table):

```
FIREBASE_PROJECT_ID=arcade-f78a5
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-…@arcade-f78a5.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----\n"
FIREBASE_WEB_API_KEY=…
FIREBASE_WEB_AUTH_DOMAIN=arcade-f78a5.firebaseapp.com
FIREBASE_WEB_PROJECT_ID=arcade-f78a5
FIREBASE_WEB_STORAGE_BUCKET=…
FIREBASE_WEB_MESSAGING_SENDER_ID=…
FIREBASE_WEB_APP_ID=…
FIREBASE_WEB_MEASUREMENT_ID=…
ADMIN_EMAILS=you@example.com
DATABASE_URL=postgresql://…-pooler…        # Neon; bookings + reviews
```

Locally, copy the pooled `DATABASE_URL` into `.env`; the Vercel variables are stored
as Secrets, so `vercel env pull` cannot read them back. The public Firebase web config
is returned to the browser by `/api/auth/client-config.js`; its values are set in
`.env.firebase.local` locally and as environment variables in Vercel. The web config
is public by design and is not an authentication credential. Sign-in providers are
declared in `firebase.json` and applied with:

```bash
npx -y firebase-tools@latest deploy --only auth --project arcade-f78a5
```

## Storage

Bookings and reviews live in **Postgres (Neon)**. `src/store.js` opens a `pg` pool on
`DATABASE_URL`, creates its schema on first use, and seeds the reviews table once
from `data/reviews.json` when it is empty. `data/gallery.json` is read-only reference
data bundled with the code. Nothing is written to disk, which is what lets the API
run unchanged on a serverless platform.

## Deployment

One Vercel project serves everything at **https://galaxyarcadians.vercel.app/**:

- `public/` is served as static output;
- `api/[...path].js` is the serverless function that hands `/api/*` to the Express app
  in `server.js`; `vercel.json` rewrites `/api/(.*)` to it, because Vercel Functions
  match only one path segment for that filename;
- bookings and reviews persist in **Neon Postgres** through the `DATABASE_URL` set in
  the Vercel project (a dedicated `arcade` database);
- `vercel.json` enables `cleanUrls` so `/admin` serves `public/admin.html`.

The required Vercel environment variables are `FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `ADMIN_EMAILS` and `DATABASE_URL`.
The production domain is already listed under Firebase **Authentication → Settings →
Authorized domains**. What is actually verified is in [docs/STATUS.md](docs/STATUS.md).

## Documentation

| Question | File |
|----------|------|
| How do I work in this repo? What are the rules? | [AGENTS.md](AGENTS.md) |
| What is true right now? What is still open? | [docs/STATUS.md](docs/STATUS.md) |
