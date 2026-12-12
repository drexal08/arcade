# Galaxy Gaming Arcade — coding agent context

Galaxy Gaming Arcade (also branded **Galaxy Gamers**) is a marketing + booking
site for a real gaming lounge on SH 6 Ave, Huye (Butare), Rwanda — near Huye
Market, Instagram `@galaxy_arcadians_`.

It is a **no-build, plain-HTML site served by a small Express API**. There is no
bundler, no framework and no client-side router: `public/index.html` is the whole
front-end, and `server.js` is the whole back-end.

This file is the map and the rules. For what is *true right now* — what is
verified, what is done, what is still open — read [`docs/STATUS.md`](docs/STATUS.md).

## Commands

```bash
npm install          # installs express, firebase-admin and pg
npm start            # node --env-file-if-exists=.env --env-file-if-exists=.env.local server.js   → http://localhost:3000
npm run dev          # same, with --watch for auto-restart
```

There is no test runner, no linter and no CI. A change is "verified" by calling
the endpoint or loading the page. See `docs/STATUS.md` for the current state.

The Firebase CLI is used ad-hoc (no global install needed):

```bash
npx -y firebase-tools@latest apps:list --project arcade-f78a5
npx -y firebase-tools@latest apps:sdkconfig WEB <appId> --project arcade-f78a5
npx -y firebase-tools@latest deploy --only auth --project arcade-f78a5
```

The Vercel CLI is used the same way — ad-hoc, before any global install. `vercel
login` is interactive, so a human runs it once. The project is already linked in this
directory (`.vercel/project.json`, git-ignored):

```bash
npx -y vercel@latest login
npx -y vercel@latest deploy --prod         # production deploy (Git deploys are off)
npx -y vercel@latest env ls --environment production
```

The project's variables are stored as Secrets, so `vercel env pull` cannot read their
values back; keep the source values in `.env`.

## Layout

| Path | What it is |
|------|------------|
| `server.js` | Express app: every API route, static serving, central error handler. Exports the app; only starts a listener when run directly |
| `api/[...path].js` | Vercel function entry — hands every `/api/*` request to the Express app; the `vercel.json` rewrite is what sends nested paths to it |
| `src/venue.js` | Venue open/closed logic, station catalogue, **server-authoritative pricing** |
| `src/store.js` | Postgres persistence for bookings / reviews; gallery is read-only JSON |
| `src/firebase.js` | Lazy Firebase Admin bootstrap, `verifyIdToken`, `isConfigured` |
| `src/auth.js` | `bearerToken`, `optionalUser` / `requireUser` / `requireAdmin`, admin allowlist |
| `public/index.html` | The entire public site — one file, inline `<style>` and inline JS |
| `public/admin.html` | Separate `/admin` dashboard (admin allowlist only) |
| `public/firebase-auth.js` | Client auth (ES module from the Firebase CDN), exposes `window.ArcadeAuth` |
| `/api/auth/client-config` | Serves `window.__FIREBASE_CONFIG__` from Firebase web environment variables |
| `public/gallery/*.jpeg` | Owner-provided full-size venue photographs |
| `public/gallery/thumbs/*.webp` | 720px WebP card thumbnails derived from the source photographs |
| `public/assets/` | Brand logo: `logo-mark.png` (cropped square for the UI), `favicon.png`, `apple-touch-icon.png`; `logo.jpeg` is the delivered source |
| `data/*.json` | Seed/reference data only: `reviews.json` seeds the reviews table once, `gallery.json` is read-only. `bookings.json` is legacy (git-ignored, no longer read) |
| `vercel.json` | Vercel config — `cleanUrls` so `/admin` serves `admin.html`, plus a rewrite of `/api/*` to the function |
| `firebase.json` | Auth-provider config for `firebase deploy --only auth` |
| `.env.example` | Documents every server variable; copy to `.env` |

## Architecture rules

- **The server owns money.** `venue.buildBooking()` recomputes every subtotal,
  discount and total in RWF. The browser only sends intent (mode, guests, station,
  hours, addons). Never trust a price from the client, and never duplicate the
  pricing maths in the front-end.
- **The front-end is one file and stays one file.** `public/index.html` carries
  Tailwind (CDN), Lucide, QRCode.js and all of its own JS. Do not introduce a build
  step, a bundler or a second stylesheet.
- **Firebase Admin must stay lazy.** `src/firebase.js` only loads the SDK inside
  `ensureFirebaseAdmin()`, so the server boots and guest bookings keep working with
  an empty `.env`. Do not move `admin.initializeApp()` to module top level.
- **Auth guards fail closed.** A request carrying a token is rejected (401) when the
  server has no credentials, rather than being silently treated as a guest. Only
  routes wrapped in `auth.optionalUser` tolerate an absent/absent-verifiable token.
- **Guest booking is a product decision, not an oversight.** Anyone can book without
  signing in; signing in unlocks "My Bookings" and lets a guest *claim* a booking
  they already made, by reference. Keep `POST /api/bookings` on `optionalUser`.
- **Admin is an email allowlist, not a role table.** `ADMIN_EMAILS` (comma-separated)
  is the only source of admin truth; `isAdmin` is computed per request in
  `src/auth.js`. There is no admin flag in the data files.
- **References are normalised, not trusted.** `store.normalizeReference()` strips a
  leading `#` and upper-cases, so `#glx-1234` and `GLX-1234` are the same booking.
- **Mutable state lives in Postgres; the repository holds only seed data.**
  `src/store.js` opens a `pg` pool on `DATABASE_URL` and creates its schema on first
  use. `data/reviews.json` seeds the reviews table once (only when it is empty);
  `data/gallery.json` is read-only and required as JSON so it is bundled with the
  function. Nothing writes to the filesystem — that is what lets the API run on a
  serverless platform. Every store function that touches the database is `async`, and
  route handlers are wrapped in `wrap()` so a rejection reaches the central error
  handler (Express 4 does not forward rejected promises on its own).

## Environment

Firebase Admin credentials are needed for sign-in and `DATABASE_URL` for bookings and
reviews; everything else has a working default.

| Variable | Required for | Notes |
|----------|--------------|-------|
| `FIREBASE_PROJECT_ID` | verifying sign-ins | `arcade-f78a5` |
| `FIREBASE_CLIENT_EMAIL` | verifying sign-ins | service-account email |
| `FIREBASE_PRIVATE_KEY` | verifying sign-ins | the PEM key; `\n` escapes are accepted |
| `ADMIN_EMAILS` | `/admin` and admin API | comma-separated; currently the owner's Gmail |
| `DATABASE_URL` | bookings + reviews | Postgres (Neon); set in the Vercel project for production + preview. Use the pooled `-pooler` string on serverless |
| `PORT` | — | defaults to 3000 |

The client half of Firebase is served from `/api/auth/client-config` using
`FIREBASE_WEB_*` environment variables. These browser values are public by design;
the server half is secret and lives in `.env`, which is git-ignored. For local
development, keep the web values in the ignored `.env.firebase.local` file.

### Secrets and authentication configuration

- Never put credentials, private keys, or service-account JSON in tracked files,
  examples, documentation, or commits. Keep server credentials in ignored `.env`
  locally and Vercel environment variables in deployed environments.
- Firebase web config is public, but keep its source in ignored `.env.firebase.local`
  locally and `FIREBASE_WEB_*` environment variables on Vercel. Do not remove the
  runtime config endpoint when removing values from Git.
- Vercel has `cleanUrls` enabled: keep the browser config route extensionless
  (`/api/auth/client-config`) so it is not redirected to an unhandled path. When
  changing auth config, verify that route returns JavaScript with non-empty required
  config fields before considering Google sign-in functional.
- Auth dialogs must remain within the viewport and scroll when their content grows,
  including when switching to Create Account on a short screen.

## Firebase

- Project `arcade-f78a5`, web app `galaxyarcadians`.
- Providers **Google** and **Email/Password** are enabled via
  `firebase deploy --only auth` (see `firebase.json`); the console is not needed to
  keep them in sync.
- New deployments must add their domain under **Authentication → Settings →
  Authorized domains**. `localhost`, `*.firebaseapp.com` and
  `galaxyarcadians.vercel.app` are already listed.
- The client loads the SDK as ES modules straight from
  `https://www.gstatic.com/firebasejs/10.12.5/…`, so a build-free app can use it.

## Deployment

Everything runs on one Vercel project, `https://galaxyarcadians.vercel.app/`:

- **Static front-end** — Vercel serves `public/` as the output directory (no build
  command, no framework).
- **API** — `api/[...path].js` is a Vercel function that hands every `/api/*`
  request to the Express app exported by `server.js`. Vercel Functions only match one
  path segment for that name, so `vercel.json` rewrites `/api/(.*)` to it; without
  that rewrite `/api/auth/config` and `/api/bookings/:reference` 404 at the edge while
  `/api/health` works. The function receives the original URL, so Express routes it
  exactly as it does locally. That is why `server.js` must keep exporting the app and
  only listen when run directly.
- **Data** — bookings and reviews go to Neon Postgres through `DATABASE_URL`, set in
  the Vercel project (production + preview). The database is a dedicated `arcade`
  database on the existing Neon project, so its tables do not mix with other apps.
  Nothing writes to the filesystem, which is read-only on serverless.
- `vercel.json` sets `cleanUrls` so `/admin` serves `public/admin.html`.

Required Vercel environment variables: `FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_WEB_API_KEY`,
`FIREBASE_WEB_AUTH_DOMAIN`, `FIREBASE_WEB_PROJECT_ID`, `FIREBASE_WEB_STORAGE_BUCKET`,
`FIREBASE_WEB_MESSAGING_SENDER_ID`, `FIREBASE_WEB_APP_ID`, `ADMIN_EMAILS` and
`DATABASE_URL`. `FIREBASE_WEB_MEASUREMENT_ID` is optional.
The production domain is already listed under Firebase **Authentication → Settings →
Authorized domains**. [`docs/STATUS.md`](docs/STATUS.md) records what is actually
verified.

## Front-end sections

Anchors in `public/index.html`, in page order: `#experiences` (four floor zones),
`#game-night-package`, `#booking-calculator`, `#games-lounge`, `#reviews`,
`#gallery-events`, `#hours-location`. Header nav, mobile menu and footer all link to
these.

Two details that surprise people:

- **Gallery source photos and the logo are real owner-provided files.**
  `data/gallery.json` names the full-size JPEG and its WebP thumbnail for each tile.
  Gallery cards load the smaller thumbnail; the lightbox uses the full-size JPEG.
  The logo lives in `public/assets/` (the square `logo-mark.png` is the cropped UI
  version; `logo.jpeg` is the source). Nothing calls the old text-to-image service.
- **The design is a pixel-perfect port** of
  `C:\Users\EKHS\Desktop\galaxy_gaming_arcade_huye_rwanda.html`. When changing
  layout, keep the editorial theme: alabaster `#FAF9F6`, obsidian `#121316`,
  gold `#D97706`, hard 1.5px borders and offset "hard shadow" cards.
