/**
 * Shared Firebase Auth client for the Galaxy Gaming Arcade site.
 *
 * Loaded as an ES module (before DOMContentLoaded) and exposes `window.ArcadeAuth`
 * so the plain-JS pages can drive sign-in without a build step.
 *
 * Firebase is optional: when `public/firebase-config.js` is empty, `configured` is
 * false, sign-in buttons explain the situation, and the site stays fully usable as
 * a guest.
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';

const config = window.__FIREBASE_CONFIG__ || {};
const configured = Boolean(config.apiKey && config.projectId && config.appId);

/* --------------------------- error messages --------------------------- */

// Firebase surfaces failures as `auth/*` codes; map them to something a guest can act on.
const ERROR_MESSAGES = {
  'auth/email-already-in-use': 'An account already exists with this email address. Try signing in instead.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/weak-password': 'Choose a stronger password of at least 6 characters.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/user-disabled': 'This account has been disabled. Please contact us.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled before it finished.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups for this site and try again.',
  'auth/unauthorized-domain': 'Google sign-in is not available on this address yet. Please use email and password.',
  'auth/operation-not-supported-in-this-environment': 'Google sign-in is not supported in this browser. Please use email and password.',
  'auth/account-exists-with-different-credential': 'This email is already registered with a different sign-in method.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled. Please contact us.',
  'auth/requires-recent-login': 'For security, please sign in again before making this change.'
};

export function authErrorMessage(error) {
  const code = error && error.code;
  if (typeof code === 'string' && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];

  const message = error instanceof Error ? error.message : '';
  const match = /\((auth\/[a-z-]+)\)/.exec(message);
  if (match && ERROR_MESSAGES[match[1]]) return ERROR_MESSAGES[match[1]];
  if (/firebase:/i.test(message)) return 'Something went wrong. Please try again.';
  return message || 'Something went wrong. Please try again.';
}

/* ------------------------------ state ------------------------------- */

const state = { ready: !configured, configured, user: null, profile: null, authEnabled: false };
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => { try { fn(state); } catch (err) { console.error(err); } });
}

export function subscribe(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

let auth = null;

/** Fetches the server-side profile (tells us whether this account is an admin). */
async function fetchProfile(idToken) {
  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.user) {
      state.authEnabled = true;
      return data.user;
    }
    if (res.status === 503) state.authEnabled = false;
    return null;
  } catch (err) {
    return null;
  }
}

async function refresh(idToken) {
  state.profile = idToken ? await fetchProfile(idToken) : null;
  emit();
}

if (configured) {
  try {
    const app = initializeApp(config);
    auth = getAuth(app);
    setPersistence(auth, browserLocalPersistence).catch(() => {});

    onAuthStateChanged(auth, async (firebaseUser) => {
      state.user = firebaseUser
        ? {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
            photoURL: firebaseUser.photoURL
          }
        : null;
      state.ready = true;
      state.profile = null;
      emit();
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken().catch(() => null);
        await refresh(token);
      }
    });
  } catch (err) {
    console.error('[auth] Firebase initialisation failed', err);
    state.ready = true;
    emit();
  }
}

/** Current ID token for authenticated API calls, or null when signed out. */
export async function getIdToken() {
  if (!auth || !auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch (err) {
    return null;
  }
}

function requireConfigured() {
  if (!configured) {
    throw new Error('Sign-in is not set up yet. Please add your Firebase web config to public/firebase-config.js.');
  }
}

export async function signInEmail(email, password) {
  requireConfigured();
  await signInWithEmailAndPassword(auth, email, password);
}

export async function signUpEmail(name, email, password) {
  requireConfigured();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(cred.user, { displayName: name }).catch(() => {});
}

export async function signInGoogle() {
  requireConfigured();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
}

export async function resetPassword(email) {
  requireConfigured();
  await sendPasswordResetEmail(auth, email);
}

export async function signOutUser() {
  if (auth) await signOut(auth);
}

window.ArcadeAuth = {
  configured,
  state,
  subscribe,
  getIdToken,
  signInEmail,
  signUpEmail,
  signInGoogle,
  resetPassword,
  signOutUser,
  authErrorMessage
};

window.dispatchEvent(new CustomEvent('arcade-auth-ready'));
