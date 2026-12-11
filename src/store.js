'use strict';

const { Pool } = require('pg');

// Read-only reference data stays in the repository and is bundled with the
// function. Only bookings and reviews are mutable, so only they need the database.
const GALLERY = require('../data/gallery.json');
const SEED_REVIEWS = require('../data/reviews.json');

const connectionString = process.env.DATABASE_URL || '';

let pool = null;
let schemaReady = null;

/** True when a database is configured (Neon injects DATABASE_URL on Vercel). */
function isConfigured() {
  return Boolean(connectionString);
}

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10000,
      ssl: /sslmode=disable/i.test(connectionString) ? false : { rejectUnauthorized: false }
    });
    // A pool-level error must not take the process down with it.
    pool.on('error', (err) => console.error('[store] Postgres pool error:', err.message));
  }
  return pool;
}

async function query(text, params) {
  if (!isConfigured()) {
    const err = new Error('No database configured. Set DATABASE_URL.');
    err.statusCode = 503;
    throw err;
  }
  return getPool().query(text, params);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS bookings (
  reference  TEXT PRIMARY KEY,
  status     TEXT NOT NULL DEFAULT 'pending',
  user_id    TEXT,
  user_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  data       JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS bookings_user_id_idx ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_user_email_idx ON bookings (lower(user_email));
CREATE INDEX IF NOT EXISTS bookings_created_at_idx ON bookings (created_at DESC);

CREATE TABLE IF NOT EXISTS reviews (
  id         TEXT PRIMARY KEY,
  rating     INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  data       JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS reviews_created_at_idx ON reviews (created_at DESC);
`;

async function seedReviews() {
  const { rows } = await query('SELECT count(*)::int AS n FROM reviews');
  if (rows[0].n > 0) return;
  for (const review of SEED_REVIEWS) {
    await query(
      `INSERT INTO reviews (id, rating, created_at, data)
       VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
      [review.id, review.rating, review.createdAt || new Date().toISOString(), review]
    );
  }
}

// Runs once per warm instance; a failure clears the cache so the next request retries.
function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await query(SCHEMA);
      await seedReviews();
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

/* ---------------- Bookings ---------------- */

function normalizeReference(value) {
  return String(value || '').trim().toUpperCase().replace(/^#/, '');
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

async function addBooking(booking) {
  await ensureSchema();
  await query(
    `INSERT INTO bookings (reference, status, user_id, user_email, created_at, data)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      normalizeReference(booking.reference),
      booking.status || 'pending',
      booking.userId || null,
      normalizeEmail(booking.userEmail) || null,
      booking.createdAt || new Date().toISOString(),
      booking
    ]
  );
  return booking;
}

async function findBooking(reference) {
  await ensureSchema();
  const { rows } = await query('SELECT data FROM bookings WHERE reference = $1', [
    normalizeReference(reference)
  ]);
  return rows[0] ? rows[0].data : null;
}

async function updateBooking(reference, patch) {
  await ensureSchema();
  const existing = await findBooking(reference);
  if (!existing) return null;

  const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  await query(
    `UPDATE bookings SET status = $2, user_id = $3, user_email = $4, data = $5
      WHERE reference = $1`,
    [
      normalizeReference(reference),
      updated.status || 'pending',
      updated.userId || null,
      normalizeEmail(updated.userEmail) || null,
      updated
    ]
  );
  return updated;
}

async function getBookings() {
  await ensureSchema();
  const { rows } = await query('SELECT data FROM bookings ORDER BY created_at DESC');
  return rows.map((row) => row.data);
}

/** Bookings owned by this account (by uid, or by the email the guest booked with). */
async function getBookingsByUser(uid, email) {
  await ensureSchema();
  const { rows } = await query(
    `SELECT data FROM bookings
      WHERE ($1 <> '' AND user_id = $1)
         OR ($2 <> '' AND lower(user_email) = $2)
      ORDER BY created_at DESC`,
    [uid || '', normalizeEmail(email)]
  );
  return rows.map((row) => row.data);
}

/**
 * Links a previously-created guest booking to the signed-in account. A booking that is
 * already owned by someone else cannot be taken over.
 */
async function claimBooking(reference, { uid, email }) {
  const booking = await findBooking(reference);
  if (!booking) return { ok: false, error: 'not_found' };
  if (booking.userId && booking.userId !== uid) return { ok: false, error: 'already_claimed' };

  const updated = await updateBooking(booking.reference, {
    userId: uid,
    userEmail: normalizeEmail(email) || booking.userEmail || null,
    claimedAt: new Date().toISOString()
  });
  return { ok: true, booking: updated };
}

/* ---------------- Reviews ---------------- */

async function getReviews() {
  await ensureSchema();
  const { rows } = await query('SELECT data FROM reviews ORDER BY created_at DESC');
  return rows.map((row) => row.data);
}

async function addReview(review) {
  await ensureSchema();
  await query(
    `INSERT INTO reviews (id, rating, created_at, data)
     VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
    [review.id, review.rating, review.createdAt || new Date().toISOString(), review]
  );
  return review;
}

async function getReviewAggregate() {
  await ensureSchema();
  const { rows } = await query(
    `SELECT count(*)::int AS count,
            coalesce(round(avg(rating)::numeric, 1), 0)::float AS average
       FROM reviews`
  );
  return { count: rows[0].count, average: rows[0].average };
}

/* ---------------- Gallery (read-only) ---------------- */

function getGallery() {
  return GALLERY;
}

module.exports = {
  isConfigured,
  addBooking,
  findBooking,
  updateBooking,
  getBookings,
  getBookingsByUser,
  claimBooking,
  getReviews,
  addReview,
  getReviewAggregate,
  getGallery
};
