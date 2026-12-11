'use strict';

const path = require('path');
const express = require('express');
const store = require('./src/store');
const venue = require('./src/venue');
const firebase = require('./src/firebase');
const auth = require('./src/auth');

const BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Lightweight request log (method, path, status, duration).
app.use((req, res, next) => {
  if (!req.path.startsWith('/api')) return next();
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.path} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

const fail = (res, code, error, details) =>
  res.status(code).json({ ok: false, error, details: details || null });

// Express 4 does not forward a rejected promise to the error handler, so async
// route handlers are wrapped explicitly to keep the central handler in charge.
const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

/* ----------------------------- Health ----------------------------- */

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'galaxy-gaming-arcade', time: new Date().toISOString() });
});

/* --------------------------- Venue status -------------------------- */

app.get('/api/status', (req, res) => {
  res.json({ ok: true, status: venue.getVenueStatus() });
});

/* ----------------------------- Catalog ----------------------------- */

app.get('/api/catalog', (req, res) => {
  const category = String(req.query.category || 'ALL').toUpperCase();
  const items =
    category === 'ALL' ? venue.CATALOG : venue.CATALOG.filter((i) => i.category === category);
  res.json({ ok: true, count: items.length, items });
});

/* ----------------------------- Gallery ----------------------------- */

app.get('/api/gallery', (req, res) => {
  const category = String(req.query.category || 'ALL').toUpperCase();
  const all = store.getGallery();
  const items = category === 'ALL' ? all : all.filter((i) => i.category === category);
  res.json({ ok: true, count: items.length, items });
});

/* ----------------------------- Reviews ----------------------------- */

app.get(
  '/api/reviews',
  wrap(async (req, res) => {
    const { average, count } = await store.getReviewAggregate();
    res.json({
      ok: true,
      average,
      count,
      google: { rating: 4.8, count: 23 },
      items: await store.getReviews()
    });
  })
);

app.post(
  '/api/reviews',
  wrap(async (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const location = String(body.location || '').trim() || 'Huye, Rwanda';
    const text = String(body.text || '').trim();
    const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));

    if (name.length < 2) return fail(res, 400, 'Please provide your name (min 2 characters).');
    if (text.length < 10) return fail(res, 400, 'Please write at least 10 characters in your review.');

    const review = await store.addReview({
      id: `rev-${Date.now()}`,
      name,
      location,
      rating,
      text,
      verified: false,
      source: 'Website',
      createdAt: new Date().toISOString()
    });

    const { average, count } = await store.getReviewAggregate();
    res.status(201).json({ ok: true, review, average, count });
  })
);

/* ------------------------------ Auth ------------------------------- */

// Firebase's browser config is public by design, but keep its source out of Git.
app.get('/api/auth/client-config.js', (req, res) => {
  const config = {
    apiKey: process.env.FIREBASE_WEB_API_KEY || '',
    authDomain: process.env.FIREBASE_WEB_AUTH_DOMAIN || '',
    projectId: process.env.FIREBASE_WEB_PROJECT_ID || '',
    storageBucket: process.env.FIREBASE_WEB_STORAGE_BUCKET || '',
    messagingSenderId: process.env.FIREBASE_WEB_MESSAGING_SENDER_ID || '',
    appId: process.env.FIREBASE_WEB_APP_ID || '',
    measurementId: process.env.FIREBASE_WEB_MEASUREMENT_ID || ''
  };
  res.type('application/javascript').send(`window.__FIREBASE_CONFIG__ = ${JSON.stringify(config)};`);
});

// Tells the frontend whether the server can verify sign-ins yet.
app.get('/api/auth/config', (req, res) => {
  res.json({ ok: true, authEnabled: firebase.isConfigured() });
});

// Returns the signed-in identity (and whether it has admin rights).
app.get('/api/auth/me', auth.requireUser, (req, res) => {
  res.json({ ok: true, user: req.user });
});

/* ---------------------------- Bookings ----------------------------- */

// Guest bookings are allowed; a signed-in caller gets the booking linked to their account.
app.post(
  '/api/bookings',
  auth.optionalUser,
  wrap(async (req, res) => {
    const result = venue.buildBooking(req.body || {});
    if (!result.ok) return fail(res, 400, result.error);

    const booking = await store.addBooking({
      ...result.booking,
      userId: req.user ? req.user.uid : null,
      userEmail: req.user ? req.user.email : null
    });
    console.log(`Booking created ${booking.reference} (${booking.total.toLocaleString()} RWF)`);
    res.status(201).json({ ok: true, booking });
  })
);

// Bookings belonging to the signed-in account.
app.get(
  '/api/bookings/mine',
  auth.requireUser,
  wrap(async (req, res) => {
    const items = await store.getBookingsByUser(req.user.uid, req.user.email);
    res.json({ ok: true, count: items.length, items });
  })
);

// Links a guest booking (by reference) to the signed-in account.
app.post(
  '/api/bookings/claim',
  auth.requireUser,
  wrap(async (req, res) => {
    const reference = String((req.body || {}).reference || '').trim();
    if (!reference) return fail(res, 400, 'A booking reference is required.');

    const result = await store.claimBooking(reference, {
      uid: req.user.uid,
      email: req.user.email
    });
    if (!result.ok) {
      if (result.error === 'not_found') return fail(res, 404, 'No booking found for that reference.');
      return fail(res, 409, 'That booking is already linked to a different account.');
    }
    res.json({ ok: true, booking: result.booking });
  })
);

app.get(
  '/api/bookings/:reference',
  wrap(async (req, res) => {
    const booking = await store.findBooking(req.params.reference);
    if (!booking) return fail(res, 404, 'Booking not found for that reference.');
    res.json({ ok: true, booking });
  })
);

/* ------------------------- Admin bookings -------------------------- */

function bookingStats(items) {
  const byStatus = BOOKING_STATUSES.reduce((acc, s) => {
    acc[s] = items.filter((b) => (b.status || 'pending') === s).length;
    return acc;
  }, {});
  return {
    total: items.length,
    byStatus,
    totalRevenue: items
      .filter((b) => b.status !== 'cancelled')
      .reduce((sum, b) => sum + (b.total || 0), 0),
    guests: items.reduce((sum, b) => sum + (b.guests || 0), 0)
  };
}

app.get(
  '/api/admin/bookings',
  auth.requireAdmin,
  wrap(async (req, res) => {
    const items = await store.getBookings();
    const status = String(req.query.status || '').toLowerCase();
    const filtered = BOOKING_STATUSES.includes(status)
      ? items.filter((b) => (b.status || 'pending') === status)
      : items;
    res.json({ ok: true, count: filtered.length, stats: bookingStats(items), items: filtered });
  })
);

app.patch(
  '/api/admin/bookings/:reference',
  auth.requireAdmin,
  wrap(async (req, res) => {
    const status = String((req.body || {}).status || '').toLowerCase();
    if (!BOOKING_STATUSES.includes(status)) {
      return fail(res, 400, `Status must be one of: ${BOOKING_STATUSES.join(', ')}.`);
    }
    const booking = await store.updateBooking(req.params.reference, { status });
    if (!booking) return fail(res, 404, 'Booking not found for that reference.');
    res.json({ ok: true, booking });
  })
);

app.get(
  '/api/admin/bookings.csv',
  auth.requireAdmin,
  wrap(async (req, res) => {
    const rows = await store.getBookings();
    const header = [
      'reference', 'createdAt', 'status', 'mode', 'name', 'userEmail', 'experience',
      'guests', 'date', 'time', 'addons', 'baseSubtotal', 'addonsSubtotal', 'discountAmount', 'total'
    ];
    const cell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const csv = [header.join(',')]
      .concat(
        rows.map((b) => {
          const addons = Object.keys(b.addons || {}).filter((k) => b.addons[k]).join(' + ');
          return [
            b.reference, b.createdAt, b.status, b.mode, b.name, b.userEmail, b.experience,
            b.guests, b.date, b.time, addons, b.baseSubtotal, b.addonsSubtotal, b.discountAmount, b.total
          ].map(cell).join(',');
        })
      )
      .join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="galaxy-bookings.csv"');
    res.send(csv);
  })
);

/* ----------------------------- Contact ----------------------------- */

app.post('/api/contact', (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const message = String(body.message || '').trim();
  if (!name || message.length < 5) return fail(res, 400, 'Name and a short message are required.');
  console.log(`Contact message from ${name}: ${message.slice(0, 80)}`);
  res.status(201).json({ ok: true, received: true });
});

/* ------------------------- Static frontend ------------------------- */

app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

// SPA-style fallback so deep links still serve the app shell. Unknown API paths
// stay JSON: on Vercel only /api/* reaches this app, so an HTML reply would be wrong.
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return fail(res, 404, 'Not found.');
  }
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Central error handler (incl. malformed JSON bodies and auth errors).
app.use((err, req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') return fail(res, 400, 'Invalid JSON body.');
  if (err && err.statusCode) return fail(res, err.statusCode, err.message);
  console.error('[server] Unhandled error:', err);
  return fail(res, 500, 'Internal server error.');
});

// Exported for Vercel: api/[...path].js hands every /api/* request to this app.
module.exports = app;

// Only start a listener when this file is the entry point (`npm start`). On Vercel
// the function runtime invokes the exported app instead, and a listener there
// would be pointless and leak connections.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Galaxy Gaming Arcade running → http://localhost:${PORT}`);
    console.log(
      firebase.isConfigured()
        ? 'Firebase Admin: configured (sign-in verification active).'
        : 'Firebase Admin: not configured — set FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY to enable sign-in.'
    );
    console.log(
      store.isConfigured()
        ? 'Postgres: configured (bookings and reviews persist).'
        : 'Postgres: not configured — set DATABASE_URL to enable bookings and reviews.'
    );
  });
}
