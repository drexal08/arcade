# Status — the current state of Galaxy Gaming Arcade

**Last updated:** 2026-12-11

This file is the single place that says what is true *now*. If anything else in the
repository contradicts it, this file wins until the other is corrected.

| Document | What it owns |
|----------|--------------|
| [`AGENTS.md`](../AGENTS.md) | How to work here: architecture rules, commands, constraints that must not be undone |
| [`README.md`](../README.md) | The product: what it does, the API, pricing, quick start |
| `docs/STATUS.md` (this file) | What is verified, what is done, what is still open |

---

## Repository

| | |
|---|---|
| Remote | `https://github.com/drexal08/arcade.git` |
| Branch | `main` (tracking `origin/main`, **committed but not pushed** — the migration, the gallery/logo fix and this status entry are local only) |
| Head | `b280f1b` — *Use real venue photos and the delivered logo; fix stuck Sign In* |
| Previous | `bdec69d` — *Record the Postgres migration commit in STATUS.md* |
| Earlier | `1a8eaa2` — *Move storage to Postgres and make the API deployable on Vercel* |
| Accounts | `f2bf0ff` — *Add Firebase sign-in, My Bookings and an admin dashboard* |
| Back-end | `bbeaeaa` — *Add Express backend and make the site fully functional* |
| First | `d35bfc4` — *Initial commit* (the pixel-perfect port of the source HTML) |
| Local | `http://localhost:3000` (`npm start`), admin at `/admin` |
| Deployed | `https://galaxyarcadians.vercel.app/` — still the **pre-migration build** (`eec46bf`): the front-end is served, the API answers `404`, and there is no database. Committing changed nothing live — see [item 1](#1-the-migration-is-ready-the-deploy-is-not) |

---

## Verified state

Everything below was checked against the tree as it stands, by calling the running
server (there is no test suite). Re-run them with the server up:

| Check | Result |
|-------|--------|
| `npm start` boots | ✅ `Galaxy Gaming Arcade running → http://localhost:3000` |
| Firebase Admin init | ✅ `Firebase Admin: configured (sign-in verification active).` |
| `GET /api/health` | ✅ `{"ok":true,"service":"galaxy-gaming-arcade",…}` |
| `GET /api/auth/config` | ✅ `{"ok":true,"authEnabled":true}` |
| `GET /api/auth/me` (no token) | ✅ `401` |
| `GET /api/auth/me` (garbage token) | ✅ `401` "Your session has expired…" |
| Firebase email/password provider | ✅ enabled (`accounts:signInWithPassword` returns `INVALID_LOGIN_CREDENTIALS`, not `OPERATION_NOT_ALLOWED` / `CONFIGURATION_NOT_FOUND`) |
| Sign-in → ID token → API | ✅ an Admin-SDK-created user signed in and received a token the server verified |
| `POST /api/bookings` (signed in) | ✅ `201`, booking stored with `userId` |
| `POST /api/bookings` (guest) | ✅ `201` |
| `GET /api/bookings/mine` | ✅ `200`, `{count, items}`; count rose to 2 after a claim |
| `POST /api/bookings/claim` | ✅ `200`, booking re-linked to the account |
| `GET /api/bookings/:reference` | ✅ `200` without auth |
| `GET /api/admin/bookings` (non-admin) | ✅ `403` "You do not have admin access." |
| `GET /api/admin/*` (no token) | ✅ `401` |
| Pricing engine | ✅ `6 guests + alcohol` → base 30,000 + add-ons 9,000 − discount 800 = **38,200 RWF** |
| `require('./server.js')` | ✅ exports the Express app (`typeof === 'function'`) — a Vercel function shape |
| `require('./api/[...path].js')` | ✅ returns the exact same object as `server.js`; the catch-all is wired to the app |
| `GET /api/health`, `/api/status`, `/api/gallery`, `/api/catalog`, `/api/auth/config` | ✅ `200` — all work with **no** `DATABASE_URL` |
| Gallery and logo assets | ✅ `GET /api/gallery` returns 5 items; every `/gallery/*.jpeg`, `/assets/logo-mark.png`, `/assets/favicon.png` and `/assets/apple-touch-icon.png` returns `200`; no text-to-image URL remains |
| `GET /api/reviews` (no `DATABASE_URL`) | ✅ `503` `{"ok":false,"error":"No database configured. Set DATABASE_URL."}` — the storage gate is an honest refusal, not a crash |
| Boot log without `DATABASE_URL` | ✅ `Postgres: not configured — set DATABASE_URL to enable bookings and reviews.` |
| Vercel `/` | ✅ `200`, serves `public/index.html` (brand present, header links to `/admin`) |
| Vercel `/firebase-config.js`, `/firebase-auth.js` | ✅ `200` (static assets served) |
| Vercel `/api/*` | ❌ `404` — the deployed build predates the migration, so the function is not live yet (see [item 1](#1-the-migration-is-ready-the-deploy-is-not)) |
| Vercel `/admin` | ❌ `404` — the deployed build predates `cleanUrls`; `/admin.html` serves |

End-to-end auth was verified with a throwaway Admin SDK user which was deleted
afterwards; the probe bookings it created were removed. With the store now on
Postgres, `data/bookings.json` is **legacy** — nothing reads or writes it (see
[item 3](#3-the-store-is-postgres-but-it-is-not-provisioned)).

**Not yet verified by a human in a browser:** My Bookings, the claim box and the
whole `/admin` page. Google sign-in itself has been confirmed by the owner (the
header switches to the account menu); the server-side counterparts are all proven,
so only the remaining DOM wiring is unchecked.

---

## History

1. **`d35bfc4` — the port.** `C:\Users\EKHS\Desktop\galaxy_gaming_arcade_huye_rwanda.html`
   was rebuilt as `public/index.html`, preserving the design (alabaster `#FAF9F6`,
   obsidian `#121316`, gold `#D97706`, Space Grotesk / Plus Jakarta Sans /
   JetBrains Mono, 1.5px borders and offset hard shadows).
2. **`bbeaeaa` — the back-end.** Express server, `src/venue.js` (hours + pricing),
   `src/store.js` (JSON persistence), the reviews form, the gallery section and the
   booking calculator wired to real endpoints instead of being static markup.
3. **`f2bf0ff` — accounts.** Firebase Auth (Google + email/password),
   `My Bookings` with claim-by-reference, and a separate `/admin` dashboard.
   The auth design was adapted from the sibling `Music/busbook` project
   (lazy admin init, bearer-token guard, fail-closed routes, Firebase error-code
   mapping), reworked for a no-build plain-JS app: the client config is served from
   `public/firebase-config.js` and the SDK is imported from the Firebase CDN as ES
   modules. Firebase project `arcade-f78a5` was located with the CLI, its providers
   enabled with `firebase deploy --only auth`, and its service account wired into
   `.env`.
4. **`c23c91c` — docs.** `STATUS.md` refreshed to record the pushed auth commit.
5. **Deployed to Vercel** — `https://galaxyarcadians.vercel.app/` serves the static
   front-end only; the API is not wired (see
   [item 1](#1-the-migration-is-ready-the-deploy-is-not)).
6. **`1a8eaa2` — the Neon + serverless migration.** Committed, not pushed, not
   deployed. The JSON file store was replaced with **Postgres** (`pg`): `src/store.js`
   is now async, creates its schema lazily, and seeds the reviews table from
   `data/reviews.json` once. `server.js` exports the app and only calls `app.listen()`
   when run directly, `api/[...path].js` was added as the Vercel catch-all that hands
   every `/api/*` request to that app, and `vercel.json` turns on `cleanUrls` so
   `/admin` resolves. Why: a Vercel function cannot write the repository filesystem,
   so the store had to move off disk *before* the API could be deployed there.
   Verified locally — the app exports, the catch-all is identical to it, and
   `/api/reviews` answers `503` without `DATABASE_URL`.
7. **`b280f1b` — real photos, the delivered logo and a sign-in fix.** The gallery
   moved off the text-to-image service: five owner-supplied photographs live in
   `public/gallery/` and `data/gallery.json` names each file, with a crop focus for
   the portrait shots. The delivered logo became `public/assets/logo-mark.png` plus
   favicons and now appears in the public and admin headers. Separately, the desktop
   **Sign In** button stayed visible after Google sign-in because its `sm:flex` class
   outranked `hidden`; `renderAuthState()` now toggles `sm:flex` instead. Verified
   locally: the gallery returns five items and every image and logo asset is `200`.

---

## What is done

**Public site** — hero, four floor zones, the Game Night Experience package, the
station catalogue, the booking + rate calculator with a server-computed RWF
breakdown, a QR arrival pass, a WhatsApp hand-off, live venue hours for
`Africa/Kigali`, seeded Google reviews plus a public review form, and a five-photo
gallery of real venue shots.

**Accounts** — Firebase Auth with Google and email/password; a header account menu;
My Bookings; claim-by-reference for bookings made as a guest; sign-out. Guests can
still book without an account.

**Admin** — `/admin`, gated by the `ADMIN_EMAILS` allowlist: all bookings, status
control (pending / confirmed / completed / cancelled), stats (total, per-status,
revenue excluding cancellations, guest count), a status filter and CSV export.

**Server** — 16 endpoints across health, venue status, catalogue, gallery, reviews,
auth, bookings and admin; a central error handler that maps malformed JSON to 400
and auth errors to their status codes; a one-line request log for `/api/*`.

---

## What is not done

Ordered by how much it matters.

### 1. The migration is ready; the deploy is not

`https://galaxyarcadians.vercel.app/` is still the **pre-migration build**: it serves
the front-end, every `/api/*` call returns `404`, and nothing is stored. The code to
fix that is written and verified locally (see [history 6](#history)), but it has not
been pushed or deployed. What is left:

- **Vercel authentication.** The CLI on this machine is logged in as `drexal08`;
  the project is not linked in this directory, so the first Vercel command will ask
  which project to use (choose `galaxyarcadians`).
- **Provision Postgres.** `DATABASE_URL` is **not** set. The Neon org here is
  Vercel-managed (`organization is managed by Vercel`), so `neon projects create`
  refuses — the database must be created through the **Vercel–Neon integration**,
  which also injects `DATABASE_URL` into the project. Locally, pull it with
  `vercel env pull .env.local`.
- **Set the Firebase env vars in the project.** `FIREBASE_PROJECT_ID`,
  `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` and `ADMIN_EMAILS` are only in the
  local `.env`; without them in Vercel, sign-in and `/admin` 401 in production.
- **Deploy, then re-verify.** `vercel deploy --prod`, then confirm `/api/*` and
  `/admin` answer on the deployed domain instead of `404`.
- **Authorized domain.** Add `galaxyarcadians.vercel.app` under **Firebase
  Authentication → Settings → Authorized domains**, or Google sign-in fails on the
  deployed domain.

Nothing about this touches `localhost`, where the whole system is proven working.

### 2. No complete signed-in browser pass

Google sign-in has been clicked through by the owner: the header switched to the
account menu, which exposed a desktop-only bug where the guest **Sign In** button
stayed visible (fixed in `renderAuthState`). Still unchecked: email/password sign-in,
the auth modal's validation, the account dropdown, the My Bookings list, the claim box,
and the `/admin` table with its status dropdowns and CSV export. This is the cheapest
remaining task and should be done before any deployment. Sign in as the address in
`ADMIN_EMAILS` to reach `/admin`.

### 3. The store is Postgres, but it is not provisioned

`src/store.js` no longer touches the filesystem: every read and write is a query
through a `pg` pool on `DATABASE_URL`, the schema is created on first use, and the
reviews table is seeded from `data/reviews.json` exactly once. That removes the old
single-process problem (two instances can no longer clobber each other's writes, and
bookings survive a deploy).

What is missing is the database itself: `DATABASE_URL` is unset, so `/api/reviews`
and every booking route answer `503` locally, and nothing is stored anywhere. The
`...-pooler` pooled connection string is the one to use on serverless. Provisioning
is the remaining blocker — see [item 1](#1-the-migration-is-ready-the-deploy-is-not).

`data/bookings.json` is now **legacy**: nothing reads or writes it, and it can be
deleted at any time.

### 4. No tests, no lint, no CI

There is not a single test. The pricing engine in `src/venue.js` is pure and
deterministic and is the most valuable thing to test first — the discount tiers,
the round-to-nearest-50 step, the add-on multiplication and the `HH:MM`/`YYYY-MM-DD`
validation are all easy to pin. There is no lint config and no workflow, unlike the
sibling `Music/class` project, which runs typecheck/lint/test/build on every push.

### 5. Reviews are public and unmoderated

`POST /api/reviews` is unauthenticated, unthrottled and inserts straight into the
`reviews` table; the new review is returned immediately. There is no spam
protection, no moderation queue and no way for an admin to delete one. Worth at
least a rate limit, or reuse of the admin allowlist for deletion.

### 6. Admin can set a status but not much else

There is no way to delete a booking, edit a guest's details, or export anything but
the whole table. `PATCH /api/admin/bookings/:reference` accepts a status and nothing
else.

### 7. The contact form only logs

`POST /api/contact` validates the name and message and prints them to the server
console. Nothing is stored and no mail is sent, so a message is lost on restart.

### 8. Loose ends

- The loose service-account JSON that was on the Desktop
  (`arcade-f78a5-firebase-adminsdk-fbsvc-52a8f57074.json`) has been **deleted**; the
  key now lives only in `.env` (git-ignored) — set the same values in the Vercel
  project's environment variables before deploying.
- `public/firebase-config.js` and `firebase.json` are committed on purpose (public
  values only). `.env` is git-ignored — keep it that way.
- The project `arcade-331ea` also exists in the Firebase account and is unused; it is
  not referenced anywhere in this repository.

---

## Design decisions worth keeping

These look like mistakes unless the reason is recorded.

- **The server prices bookings, never the browser.** `venue.buildBooking()` is the
  only place money is computed; the client sends intent only. A "helpful" client-side
  price is a bug waiting to be exploited.
- **Firebase Admin is loaded lazily.** `ensureFirebaseAdmin()` is called inside
  `verifyIdToken`, so an empty `.env` still boots and guest bookings still work. An
  eager `initializeApp()` at import time would break that.
- **No build step.** Tailwind, Lucide, QRCode.js and Firebase all come from CDNs, and
  the whole front-end is one HTML file. This keeps deploy trivial and the port
  faithful to the source design; it is why the web config is a plain JS file rather
  than build-time environment variables.
- **Admins are an email allowlist, not a role table.** `ADMIN_EMAILS` is the single
  source of truth, evaluated per request. There is no admin bit in the data files to
  drift out of sync.
- **Admin routes fail closed.** A token the server cannot verify is a 401, never a
  silent downgrade to guest. Only `/api/bookings` opts into `optionalUser`.
- **Claiming is additive and one-way.** A booking already owned by another uid cannot
  be taken over (`409`), and bookings are matched to an account by uid *or* the email
  they were booked with, so a guest who signs in with the same address sees their
  history without claiming.
- **Discounts round to the nearest 50 RWF** (`Math.round(x / 50) * 50`) — RWF has no
  small change in practice, and a clean number is what the desk quotes.
- **Mutable state lives in Postgres; the repository holds only seed data.**
  `src/store.js` queries `DATABASE_URL` and never writes a file. `data/gallery.json`
  and `data/reviews.json` are read-only inputs (the gallery is served straight from
  the JSON; the reviews seed the table once). A schema created on first use keeps a
  fresh database working with no migration step — do not add a startup-only
  `CREATE TABLE` that a cold function would skip.
- **`data/` is not edited by hand.** `data/bookings.json` is legacy and unused, and
  the reviews table is seeded from `data/reviews.json` only while it is empty —
  editing either after the first boot has no effect.
