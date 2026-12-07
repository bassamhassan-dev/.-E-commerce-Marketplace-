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
