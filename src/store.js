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

function findBooking(reference) {
  const target = normalizeReference(reference);
  return getBookings().find((b) => normalizeReference(b.reference) === target) || null;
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
  getReviews,
  addReview,
  getReviewAggregate,
  getGallery
};
