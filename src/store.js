'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILES = {
  bookings: path.join(DATA_DIR, 'bookings.json'),
  reviews: path.join(DATA_DIR, 'reviews.json'),
  gallery: path.join(DATA_DIR, 'gallery.json')
};

const cache = {};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readRaw(key, fallback) {
  ensureDataDir();
  const file = FILES[key];
  if (!fs.existsSync(file)) {
    writeRaw(key, fallback);
    return JSON.parse(JSON.stringify(fallback));
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (err) {
    console.error(`[store] Failed to parse ${file}, using fallback.`, err.message);
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeRaw(key, data) {
  ensureDataDir();
  const file = FILES[key];
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function load(key, fallback) {
  if (!cache[key]) cache[key] = readRaw(key, fallback);
  return cache[key];
}

function persist(key) {
  writeRaw(key, cache[key] || []);
}

/* ---------------- Bookings ---------------- */

function getBookings() {
  return load('bookings', []);
}

function addBooking(booking) {
  const list = getBookings();
  list.unshift(booking);
  persist('bookings');
  return booking;
}

function normalizeReference(value) {
  return String(value || '').trim().toUpperCase().replace(/^#/, '');
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function findBooking(reference) {
  const target = normalizeReference(reference);
  return getBookings().find((b) => normalizeReference(b.reference) === target) || null;
}

function updateBooking(reference, patch) {
  const target = normalizeReference(reference);
  const list = getBookings();
  const index = list.findIndex((b) => normalizeReference(b.reference) === target);
  if (index === -1) return null;
  list[index] = { ...list[index], ...patch, updatedAt: new Date().toISOString() };
  persist('bookings');
  return list[index];
}

/** Bookings owned by this account (by uid, or by the email the guest booked with). */
function getBookingsByUser(uid, email) {
  const targetEmail = normalizeEmail(email);
  return getBookings().filter(
    (b) =>
      (uid && b.userId === uid) ||
      (targetEmail && normalizeEmail(b.userEmail) === targetEmail)
  );
}

/**
 * Links a previously-created guest booking to the signed-in account. A booking that is
 * already owned by someone else cannot be taken over.
 */
function claimBooking(reference, { uid, email }) {
  const booking = findBooking(reference);
  if (!booking) return { ok: false, error: 'not_found' };
  if (booking.userId && booking.userId !== uid) return { ok: false, error: 'already_claimed' };

  const updated = updateBooking(booking.reference, {
    userId: uid,
    userEmail: normalizeEmail(email) || booking.userEmail || null,
    claimedAt: new Date().toISOString()
  });
  return { ok: true, booking: updated };
}

/* ---------------- Reviews ---------------- */

function getReviews() {
  return load('reviews', []);
}

function addReview(review) {
  const list = getReviews();
  list.unshift(review);
  persist('reviews');
  return review;
}

function getReviewAggregate() {
  const list = getReviews();
  const count = list.length;
  const average = count
    ? Math.round((list.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
    : 0;
  return { count, average };
}

/* ---------------- Gallery ---------------- */

function getGallery() {
  return load('gallery', []);
}

module.exports = {
  getBookings,
  addBooking,
  findBooking,
  updateBooking,
  getBookingsByUser,
  claimBooking,
  getReviews,
  addReview,
  getReviewAggregate,
  getGallery
};
