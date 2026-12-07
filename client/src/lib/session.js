/**
 * What survives a reload: the access token and the last known user.
 *
 * The refresh token is not here and cannot be: the API keeps it in an httpOnly
 * cookie. So a stored access token that has expired is cheap to replace with
 * one POST to /auth/refresh, and clearing this on sign-out only forgets the
 * fast path, not the security boundary.
 */
const KEY = 'dokkan-session-v1';

/**
 * Whether this browser has ever had a session here.
 *
 * The refresh token is an httpOnly cookie, so JavaScript cannot look at it and
 * ask. This marker is the next best thing: written when someone signs in and
 * cleared when they sign out, so a first visit from a signed-out visitor makes
 * no auth request at all. Without it the client POSTed /auth/refresh on every
 * cold load and collected a 401 for its trouble.
 */
const SEEN_KEY = 'dokkan-has-session-v1';

/** True when this browser has a session to renew, by the only means it has. */
export function mayHaveSession() {
  try {
    if (window.localStorage.getItem(SEEN_KEY) === '1') return true;
    return readStoredSession() !== null;
  } catch {
    return false;
  }
}

/**
 * Whether this tab has already asked the API who it is.
 *
 * The marker above is written by a sign-in in this browser, but it is not the
 * only way to have a session: the refresh token is an httpOnly cookie, so a
 * browser can hold a good session with nothing in localStorage (storage cleared,
 * a sign-in from another tab, a privacy setting that wipes it). Asking once per
 * tab costs one 401 for a visitor who never signed in; asking on every load is
 * what the marker was there to avoid.
 */
const PROBE_KEY = 'dokkan-probed-v1';

export function hasProbed() {
  try {
    return window.sessionStorage.getItem(PROBE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markProbed() {
  try {
    window.sessionStorage.setItem(PROBE_KEY, '1');
  } catch {
    /* storage can be blocked; asking again is only a wasted request */
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* storage can be blocked; the visit still works */
  }
}

function clearSeen() {
  try {
    window.localStorage.removeItem(SEEN_KEY);
  } catch {
    /* nothing to do */
  }
}

export function readStoredSession() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!parsed || typeof parsed.accessToken !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function storeSession({ accessToken, expiresIn, user }) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ accessToken, expiresIn, user }));
    markSeen();
  } catch {
    /* storage can be blocked; the session still works for this visit */
  }
}

export function clearStoredSession() {
  try {
    window.localStorage.removeItem(KEY);
    clearSeen();
  } catch {
    /* nothing to do */
  }
}
