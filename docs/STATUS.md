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
| Branch | `main` (tracking `origin/main`, in sync) |
| Head | `c23c91c` — *Record the pushed auth commit in STATUS.md* (docs only) |
| Previous | `f2bf0ff` — *Add Firebase sign-in, My Bookings and an admin dashboard* |
| Earlier | `bbeaeaa` — *Add Express backend and make the site fully functional* |
| First | `d35bfc4` — *Initial commit* (the pixel-perfect port of the source HTML) |
| Local | `http://localhost:3000` (`npm start`), admin at `/admin` |
| Deployed | `https://galaxyarcadians.vercel.app/` — **static front-end only**, the API is not deployed and returns `404`; see ["The Vercel deploy is static-only"](#1-the-vercel-deploy-is-static-only) |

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
| Vercel `/` | ✅ `200`, serves `public/index.html` (brand present, header links to `/admin`) |
| Vercel `/firebase-config.js`, `/firebase-auth.js` | ✅ `200` (static assets served) |
| Vercel `/api/*` | ❌ `404` — the Express API is not deployed (see [item 1](#1-the-vercel-deploy-is-static-only)) |
| Vercel `/admin` | ❌ `404` — clean URLs are off; `/admin.html` would serve |

End-to-end auth was verified with a throwaway Admin SDK user which was deleted
afterwards; the probe bookings it created were removed, so `data/bookings.json`
is empty.

**Not yet verified by a human in a browser:** the Google popup, the auth modal, My
Bookings, and the whole `/admin` page. Their server-side counterparts are all proven;
only the DOM wiring is unchecked.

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
   [item 1](#1-the-vercel-deploy-is-static-only)).

---

## What is done

**Public site** — hero, four floor zones, the Game Night Experience package, the
station catalogue, the booking + rate calculator with a server-computed RWF
breakdown, a QR arrival pass, a WhatsApp hand-off, live venue hours for
`Africa/Kigali`, seeded Google reviews plus a public review form, and a nine-tile
gallery generated from text prompts.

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

### 1. The Vercel deploy is static-only

`https://galaxyarcadians.vercel.app/` exists and serves the front-end, but **the
Express API is not running there** — every `/api/*` call returns `404`, so booking,
reviews, gallery, sign-in and `/admin` are all inert in production.

Reasons, and what each needs:

- **No serverless entry.** `server.js` calls `app.listen()` and does not export the
  app, and there is no `vercel.json`. Vercel therefore treats the repo as a static
  site and only serves `public/`. Wiring the API needs the app exported and a
  rewrite/`@vercel/node` function — or, simpler, hosting the API on a Node host
  (Render, Railway, Fly, a VPS) and pointing the front-end at it.
- **No environment variables.** `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`,
  `FIREBASE_PRIVATE_KEY` and `ADMIN_EMAILS` are not set in the Vercel project, so
  sign-in and `/admin` would 401 even once the API is reachable.
- **The store cannot write.** `src/store.js` writes JSON files into `data/`, but a
  serverless filesystem is read-only apart from `/tmp` — see item 3. This is the
  real blocker: persistence must move off local files before bookings can be taken
  in production.
- **`/admin` 404s** because clean URLs are off on Vercel; `/admin.html` works. Enable
  `cleanUrls` in `vercel.json` to fix.
- **Authorized domain.** Add `galaxyarcadians.vercel.app` under **Firebase
  Authentication → Settings → Authorized domains**, or Google sign-in will fail on
  the deployed domain.

Nothing about this touches `localhost`, where the whole system is proven working.

### 2. No signed-in browser pass

Every server path is proven, but no human has clicked through: the Google popup, the
email/password form, the auth modal's validation, the account dropdown, the My
Bookings list, the claim box, and the `/admin` table with its status dropdowns and
CSV button. This is the cheapest remaining task and should be done before any
deployment. Sign in as the address in `ADMIN_EMAILS` to reach `/admin`.

### 3. Storage is a single-process JSON file

`src/store.js` caches in memory and rewrites the whole file on every write. That is
fine for one long-lived process and wrong for anything else:

- two instances behind a load balancer will lose each other's writes;
- a platform with an ephemeral filesystem (most free tiers) will erase bookings on
  every deploy;
- nothing backs the data up.

There is no migration path in the repository. Moving to a real database (or at
minimum a persistent volume plus a single instance) is a prerequisite for going live
with real bookings.

### 4. No tests, no lint, no CI

There is not a single test. The pricing engine in `src/venue.js` is pure and
deterministic and is the most valuable thing to test first — the discount tiers,
the round-to-nearest-50 step, the add-on multiplication and the `HH:MM`/`YYYY-MM-DD`
validation are all easy to pin. There is no lint config and no workflow, unlike the
sibling `Music/class` project, which runs typecheck/lint/test/build on every push.

### 5. The gallery depends on an external service

`galleryImageUrl()` renders
`https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=…`. Nothing is stored
locally, so if that endpoint is unreachable the gallery is empty and no repository
change can fix it. Storing real photographs (or the generated PNGs) is the durable
alternative, and would let the tiles be replaced with actual venue shots.

### 6. Reviews are public and unmoderated

`POST /api/reviews` is unauthenticated, unthrottled and appends directly to
`data/reviews.json`; the new review is rendered immediately. There is no spam
protection, no moderation queue and no way for an admin to delete one. Worth at
least a rate limit, or reuse of the admin allowlist for deletion.

### 7. Admin can set a status but not much else

There is no way to delete a booking, edit a guest's details, or export anything but
the whole table. `PATCH /api/admin/bookings/:reference` accepts a status and nothing
else.

### 8. The contact form only logs

`POST /api/contact` validates the name and message and prints them to the server
console. Nothing is stored and no mail is sent, so a message is lost on restart.

### 9. Loose ends

- The loose service-account JSON that was on the Desktop
  (`arcade-f78a5-firebase-adminsdk-fbsvc-52a8f57074.json`) has been **deleted**; the
  key now lives only in `.env` (git-ignored) — set the same values in the Vercel
  project's environment variables when the API is deployed.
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
- **`data/` is edited by restarting, not by hand.** The store caches in memory;
  hand-editing a JSON file while the server runs has no effect.
