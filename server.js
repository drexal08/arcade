'use strict';

const path = require('path');
const express = require('express');
const store = require('./src/store');
const venue = require('./src/venue');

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

app.get('/api/reviews', (req, res) => {
  const { average, count } = store.getReviewAggregate();
  res.json({
    ok: true,
    average,
    count,
    google: { rating: 4.8, count: 23 },
    items: store.getReviews()
  });
});

app.post('/api/reviews', (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const location = String(body.location || '').trim() || 'Huye, Rwanda';
  const text = String(body.text || '').trim();
  const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));

  if (name.length < 2) return fail(res, 400, 'Please provide your name (min 2 characters).');
  if (text.length < 10) return fail(res, 400, 'Please write at least 10 characters in your review.');

  const review = store.addReview({
    id: `rev-${Date.now()}`,
    name,
    location,
    rating,
    text,
    verified: false,
    source: 'Website',
    createdAt: new Date().toISOString()
  });

  const { average, count } = store.getReviewAggregate();
  res.status(201).json({ ok: true, review, average, count });
});

/* ---------------------------- Bookings ----------------------------- */

app.post('/api/bookings', (req, res) => {
  const result = venue.buildBooking(req.body || {});
  if (!result.ok) return fail(res, 400, result.error);
  const booking = store.addBooking(result.booking);
  console.log(`Booking created ${booking.reference} (${booking.total.toLocaleString()} RWF)`);
  res.status(201).json({ ok: true, booking });
});

app.get('/api/bookings', (req, res) => {
  const items = store.getBookings();
  res.json({ ok: true, count: items.length, items });
});

app.get('/api/bookings/:reference', (req, res) => {
  const booking = store.findBooking(req.params.reference);
  if (!booking) return fail(res, 404, 'Booking not found for that reference.');
  res.json({ ok: true, booking });
});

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

// SPA-style fallback so deep links still serve the app shell.
app.use((req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Central error handler (incl. malformed JSON bodies).
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') return fail(res, 400, 'Invalid JSON body.');
  console.error('[server] Unhandled error:', err);
  return fail(res, 500, 'Internal server error.');
});

app.listen(PORT, () => {
  console.log(`Galaxy Gaming Arcade running → http://localhost:${PORT}`);
});
