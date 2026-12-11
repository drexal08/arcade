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
| Branch | `main` (tracking `origin/main`, **7 commits ahead** — the migration, the gallery/logo fix, the deploy fixes and the docs entries are committed but not pushed) |
| Head | `99ef8c8` — *Route nested API paths to the Express function on Vercel* |
| Previous | `a369cd2` — *Clean up unused catch bindings flagged by aislop* |
| Earlier | `a22d99e` — *Record the gallery/logo and sign-in fix in STATUS.md* |
| Accounts | `f2bf0ff` — *Add Firebase sign-in, My Bookings and an admin dashboard* |
| Back-end | `bbeaeaa` — *Add Express backend and make the site fully functional* |
| First | `d35bfc4` — *Initial commit* (the pixel-perfect port of the source HTML) |
| Local | `http://localhost:3000` (`npm start`), admin at `/admin` |
| Deployed | `https://galaxyarcadians.vercel.app/` — ✅ **live with the full API** (deployment `dpl_BN1Zv9ke7J7mPxVArrwE2Quaf2zN`): front-end, `/admin`, every `/api/*` route and the Postgres store work. Earlier deployments were the pre-migration static build |

---

## Verified state

Everything below was checked against the tree as it stands, by calling the running
server, and the Vercel rows by calling the live domain (there is no test suite).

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
| `require('./api/[...path].js')` | ✅ returns the exact same object as `server.js`; the `vercel.json` rewrite sends `/api/*` to it |
| Postgres | ✅ dedicated `arcade` database on the Neon project; `bookings` + `reviews` created on first use, reviews seeded (3 rows) |
| `GET /api/health`, `/api/status`, `/api/gallery`, `/api/catalog`, `/api/auth/config` | ✅ `200` — none of them needs the database |
| Gallery and logo assets | ✅ Local `GET /api/gallery` returns 12 items and every image returns `200`; production was last verified with 5 items and needs a new deployment to pick up the additions. No text-to-image URL remains |
| `GET /api/reviews` with `DATABASE_URL` | ✅ `200`, 3 reviews from Postgres |
| Storage gate (verified with `DATABASE_URL` unset) | ✅ `/api/reviews` returned `503` `{"ok":false,"error":"No database configured. Set DATABASE_URL."}` — an honest refusal, not a crash |
| Boot log without `DATABASE_URL` | ✅ `Postgres: not configured — set DATABASE_URL to enable bookings and reviews.` |
| Vercel `/` and `/admin` | ✅ `200`; `cleanUrls` serves `admin.html` at `/admin`, and the page carries the logo and sign-in fix |
| Vercel `/firebase-config.js`, `/firebase-auth.js` | ✅ `200` (static assets served) |
| Vercel `/api/health`, `/api/status`, `/api/gallery`, `/api/catalog`, `/api/auth/config`, `/api/reviews` | ✅ `200`; `authEnabled: true`, gallery `5`, reviews `3` from Postgres |
| Vercel nested API paths | ✅ `/api/auth/me`, `/api/bookings/mine` and `/api/admin/bookings` answer `401` JSON, so the rewrite really reaches the function |
| Vercel unknown API path | ✅ `/api/nope/x` → `404` JSON (not the HTML shell) |
| Vercel malformed JSON | ✅ `POST /api/bookings` with `{bad json` → `400` |
| Vercel assets | ✅ logo, favicons and all five `/gallery/*.jpeg` files `200` |

End-to-end auth was verified with a throwaway Admin SDK user which was deleted
afterwards; the probe bookings it created were removed. With the store now on
Postgres, `data/bookings.json` is **legacy** — nothing reads or writes it.

**Not yet verified by a human in a browser:** My Bookings, the claim box and the
whole `/admin` page. Google sign-in itself has been confirmed by the owner (the
header switches to the account menu); the server-side counterparts are all proven,
so only the remaining DOM wiring is unchecked. Run that pass against the live site,
not just `localhost`.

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
5. **First Vercel deployment** — `https://galaxyarcadians.vercel.app/` served the
   static front-end only; the API was not wired (superseded by item 8).
6. **`1a8eaa2` — the Neon + serverless migration.** Committed, not pushed at the
   time; superseded by item 8. The JSON file store was replaced with
   **Postgres** (`pg`): `src/store.js`
   is now async, creates its schema lazily, and seeds the reviews table from
   `data/reviews.json` once. `server.js` exports the app and only calls `app.listen()`
   when run directly, `api/[...path].js` was added to hand `/api/*` requests to that
   app (nested paths needed the rewrite added in item 8), and `vercel.json` turns on
   `cleanUrls` so `/admin` resolves. Why: a Vercel function cannot write the
   repository filesystem, so the store had to move off disk *before* the API could be
   deployed there. Verified locally — the app exports, the function is identical to
   it, and `/api/reviews` answers `503` without `DATABASE_URL`.
7. **`b280f1b` — real photos, the delivered logo and a sign-in fix.** The gallery
   moved off the text-to-image service: five owner-supplied photographs live in
   `public/gallery/` and `data/gallery.json` names each file, with a crop focus for
   the portrait shots. The delivered logo became `public/assets/logo-mark.png` plus
   favicons and now appears in the public and admin headers. Separately, the desktop
   **Sign In** button stayed visible after Google sign-in because its `sm:flex` class
   outranked `hidden`; `renderAuthState()` now toggles `sm:flex` instead. Verified
   locally: the gallery returns five items and every image and logo asset is `200`.
8. **The production deploy.** `vercel link` bound this directory to the existing
   `drexal08s-projects/arcade` project, the five server variables were added to its
   production and preview environments, and `vercel deploy --prod` shipped the
   migration and the real photo/logo build. Bookings and reviews use a dedicated
   `arcade` database created on the existing Neon project (the scoped Neon key cannot
   create a new project), so its tables stay separate from the other apps on that
   branch. The first deploy exposed a Vercel routing quirk: `api/[...path].js` matched
   only one path segment, so `/api/auth/config` and every nested route 404'd at the
   edge while `/api/health` worked. `99ef8c8` added a `/api/(.*)` rewrite to that
   function and a JSON 404 for unknown API paths. Verified on the live domain: the
   page, `/admin`, every API route, the Postgres reviews and all image assets answer
   `200`; the guards answer `401`. Google sign-in is allowed because
   `galaxyarcadians.vercel.app` is already in Firebase's authorized domains.
9. **Expand the gallery with seven more owner-supplied photos.** Added seven
   additional photographs from `Music/Pics For GGA` to `public/gallery/` and
   `data/gallery.json`, bringing the source gallery to twelve items. Production
   still serves the previously deployed five-item gallery until a new deploy.

---

## What is done

**Public site** — hero, four floor zones, the Game Night Experience package, the
station catalogue, the booking + rate calculator with a server-computed RWF
breakdown, a QR arrival pass, a WhatsApp hand-off, live venue hours for
`Africa/Kigali`, seeded Google reviews plus a public review form, and a twelve-photo
gallery of owner-supplied venue shots.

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

### 1. The deploy is live, but the commits are not pushed

`https://galaxyarcadians.vercel.app/` runs this tree and the API works, but
`origin/main` is seven commits behind. `git push` is the remaining step. Related:
GitHub-triggered deployments are disabled on the Vercel project
(`gitProviderOptions.createDeployments: "disabled"`), so a push will not redeploy by
itself — deploy with `npx -y vercel@latest deploy --prod`, or re-enable Git
deployments in the project settings.

### 2. No complete signed-in browser pass

Google sign-in has been clicked through by the owner: the header switched to the
account menu, which exposed a desktop-only bug where the guest **Sign In** button
stayed visible (fixed in `renderAuthState`). Still unchecked: email/password sign-in,
the auth modal's validation, the account dropdown, the My Bookings list, the claim box,
and the `/admin` table with its status dropdowns and CSV export. This is the cheapest
remaining task; run it against the live site, signing in as the address in
`ADMIN_EMAILS` to reach `/admin`.

### 3. No tests, no lint, no CI

There is not a single test. The pricing engine in `src/venue.js` is pure and
deterministic and is the most valuable thing to test first — the discount tiers,
the round-to-nearest-50 step, the add-on multiplication and the `HH:MM`/`YYYY-MM-DD`
validation are all easy to pin. There is no lint config and no workflow, unlike the
sibling `Music/class` project, which runs typecheck/lint/test/build on every push.

### 4. Reviews are public and unmoderated

`POST /api/reviews` is unauthenticated, unthrottled and inserts straight into the
`reviews` table; the new review is returned immediately. There is no spam
protection, no moderation queue and no way for an admin to delete one. Worth at
least a rate limit, or reuse of the admin allowlist for deletion.

### 5. Admin can set a status but not much else

There is no way to delete a booking, edit a guest's details, or export anything but
the whole table. `PATCH /api/admin/bookings/:reference` accepts a status and nothing
else.

### 6. The contact form only logs

`POST /api/contact` validates the name and message and prints them to the server
console. Nothing is stored and no mail is sent, so a message is lost on restart.

### 7. Loose ends

- The loose service-account JSON that was on the Desktop
  (`arcade-f78a5-firebase-adminsdk-fbsvc-52a8f57074.json`) has been **deleted**; the
  key now lives only in `.env` (git-ignored) and in the Vercel project's production
  and preview environment variables.
- The database is a dedicated `arcade` database on the Neon project, not a separate
  Neon project: the same branch also hosts another app's database, so they share
  compute and free-tier quotas but not tables. A separate project would isolate those
  limits if that ever matters.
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
