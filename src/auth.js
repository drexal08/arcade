'use strict';

const { isConfigured, verifyIdToken } = require('./firebase');

/**
 * Authorisation helpers.
 *
 * Humans authenticate with a Firebase ID token sent as `Authorization: Bearer <token>`.
 * Guests are allowed through `optionalUser`; privileged routes use `requireUser` /
 * `requireAdmin`. Everything fails closed.
 */

function bearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

/** Comma-separated allowlist of admin emails (case-insensitive). */
function adminEmails() {
  return String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function isAdminEmail(email) {
  if (!email) return false;
  return adminEmails().includes(String(email).trim().toLowerCase());
}

function authError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

/**
 * Verifies the bearer token when present and returns a compact user object, or null
 * for a genuine guest. A malformed/expired token is an error, never a silent guest.
 */
async function resolveUser(req) {
  const idToken = bearerToken(req);
  if (!idToken) return null;

  if (!isConfigured()) {
    throw authError(
      'Sign-in is not available yet: the server is missing its Firebase Admin credentials.',
      503
    );
  }

  let decoded;
  try {
    decoded = await verifyIdToken(idToken);
  } catch (err) {
    throw authError('Your session has expired. Please sign in again.', 401);
  }

  return {
    uid: decoded.uid,
    email: decoded.email || null,
    name: decoded.name || null,
    picture: decoded.picture || null,
    isAdmin: isAdminEmail(decoded.email)
  };
}

/** Attaches req.user (or null). Never rejects — for guest-friendly endpoints. */
async function optionalUser(req, res, next) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (err) {
    next(err);
  }
}

/** Requires a valid, verified sign-in. */
async function requireUser(req, res, next) {
  let user;
  try {
    user = await resolveUser(req);
  } catch (err) {
    return next(err);
  }
  if (!user) {
    const err = authError('Authentication required.', 401);
    return next(err);
  }
  req.user = user;
  next();
}

/** Requires a signed-in user whose email is on the ADMIN_EMAILS allowlist. */
async function requireAdmin(req, res, next) {
  let user;
  try {
    user = await resolveUser(req);
  } catch (err) {
    return next(err);
  }
  if (!user) return next(authError('Authentication required.', 401));
  if (!user.isAdmin) return next(authError('You do not have admin access.', 403));
  req.user = user;
  next();
}

module.exports = {
  resolveUser,
  optionalUser,
  requireUser,
  requireAdmin,
  isAdminEmail,
  adminEmails
};
