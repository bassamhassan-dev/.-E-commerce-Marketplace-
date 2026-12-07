/**
 * What survives a reload: the access token and the last known user.
 *
 * The refresh token is not here and cannot be: the API keeps it in an httpOnly
 * cookie. So a stored access token that has expired is cheap to replace with
 * one POST to /auth/refresh, and clearing this on sign-out only forgets the
 * fast path, not the security boundary.
 */
const KEY = 'dokkan-session-v1';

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
  } catch {
    /* storage can be blocked; the session still works for this visit */
  }
}

export function clearStoredSession() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}
