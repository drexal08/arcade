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
cp .env.example .env      # then fill in the Firebase Admin values (see below)
npm start                 # → http://localhost:3000
```

`npm run dev` is the same with `--watch`.

The site works **without** any credentials: the catalogue, venue hours, gallery,
reviews and guest bookings all function. Only sign-in and `/admin` need Firebase.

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
- **Gallery & Events** — nine tiles showing the floor zones and event nights.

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
ADMIN_EMAILS=you@example.com
```

The public Firebase web config lives in `public/firebase-config.js`. Sign-in
providers are declared in `firebase.json` and applied with:

```bash
npx -y firebase-tools@latest deploy --only auth --project arcade-f78a5
```

## Storage

Bookings, reviews and gallery items are JSON files under `data/`, written
atomically (temp file + rename). `data/bookings.json` is git-ignored. Editing a
file by hand requires a server restart, and the store assumes a single server
process — see [docs/STATUS.md](docs/STATUS.md) before running more than one.

## Deployment

Live at **https://galaxyarcadians.vercel.app/** — but that is the **static front-end
only**. The Express API is not deployed, so `/api/*` returns `404` and booking,
reviews, sign-in and `/admin` do not work there yet. The full explanation and the
fix list are in
[docs/STATUS.md → the Vercel deploy is static-only](docs/STATUS.md#1-the-vercel-deploy-is-static-only).

Making it work end-to-end needs: the API on a Node host (or as a Vercel function),
the four environment variables set there, the JSON store replaced with persistent
storage, and `galaxyarcadians.vercel.app` added to Firebase **Authorized domains**.

## Documentation

| Question | File |
|----------|------|
| How do I work in this repo? What are the rules? | [AGENTS.md](AGENTS.md) |
| What is true right now? What is still open? | [docs/STATUS.md](docs/STATUS.md) |
