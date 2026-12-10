'use strict';

/**
 * Firebase Admin SDK bootstrap.
 *
 * The SDK is only loaded the first time a token actually needs verifying, so the
 * server still starts (and guest bookings still work) when no service-account
 * credentials are present. Credentials come from the environment:
 *
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY   (keep newlines escaped as \n)
 */

let initialized = false;
let cachedAdmin = null;

function realAdmin() {
  if (!cachedAdmin) {
    cachedAdmin = require('firebase-admin');
  }
  return cachedAdmin;
}

function getRequiredEnv(name) {
  const raw = process.env[name];
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function stripWrappingQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function getServiceAccount() {
  const projectId = stripWrappingQuotes(getRequiredEnv('FIREBASE_PROJECT_ID'));
  const clientEmail = stripWrappingQuotes(getRequiredEnv('FIREBASE_CLIENT_EMAIL'));
  const privateKeyRaw = stripWrappingQuotes(getRequiredEnv('FIREBASE_PRIVATE_KEY'));
  const privateKey = privateKeyRaw.replace(/\\n/g, '\n').trim();

  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    throw new Error(
      'FIREBASE_PRIVATE_KEY is not valid. Paste the service account private_key string and keep newlines escaped as \\n.'
    );
  }
  if (!projectId || !clientEmail.includes('@')) {
    throw new Error(
      'Firebase Admin credentials look invalid. Ensure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY all come from the same service account JSON.'
    );
  }
  return { projectId, clientEmail, privateKey };
}

/** True when the three service-account env vars are present. */
function isConfigured() {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID &&
      process.env.FIREBASE_CLIENT_EMAIL &&
      process.env.FIREBASE_PRIVATE_KEY
  );
}

/** Lazy init so a missing config surfaces as a clear JSON error, not a crash at boot. */
function ensureFirebaseAdmin() {
  const admin = realAdmin();
  if (initialized) return admin;

  const serviceAccount = getServiceAccount();
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  initialized = true;
  return admin;
}

/** Verifies a Firebase ID token and returns its decoded claims. */
async function verifyIdToken(idToken) {
  return ensureFirebaseAdmin().auth().verifyIdToken(idToken);
}

module.exports = {
  isConfigured,
  ensureFirebaseAdmin,
  verifyIdToken
};
