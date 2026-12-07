import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ApiError, request, setAccessToken } from '../lib/api';
import { clearStoredSession, mayHaveSession, readStoredSession, storeSession } from '../lib/session';

const AuthContext = createContext(null);

/**
 * The boot exchange, run at most once at a time.
 *
 * Two mounts (React's double render, or a second surface on the same tab) must
 * not both hit `/auth/refresh`: the API rotates the refresh token and treats a
 * second use of the old one as a stolen session, which would sign the visitor
 * out for doing nothing wrong. One promise is shared until it settles.
 */
let bootRequest = null;
let primed = false;

/**
 * The stored token, in place before the first screen's effect runs.
 *
 * React runs a child's effect before its provider's, so a page that asks for
 * its data on mount used to call the API before the session had been restored
 * and read the 401 as an empty list: the checkout showed no saved address.
 * This is idempotent and never renews anything; the refresh stays in boot.
 */
function primeStoredToken() {
  if (primed) return;
  primed = true;

  const stored = readStoredSession();
  if (stored?.accessToken) setAccessToken(stored.accessToken);
}

function bootSession() {
  if (bootRequest) return bootRequest;

  bootRequest = (async () => {
    const stored = readStoredSession();
    if (stored) setAccessToken(stored.accessToken);

    if (stored) {
      try {
        const me = await request('/api/v1/auth/me');
        return { accessToken: stored.accessToken, expiresIn: stored.expiresIn, user: me.user };
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
      }
    }

    // Nothing to renew on a first visit from a signed-out visitor: no stored
    // session and no marker that one ever existed. Asking anyway is what put a
    // 401 in the console of every anonymous page load.
    if (!stored && !mayHaveSession()) return null;

    return request('/api/v1/auth/refresh', { method: 'POST', auth: false });
  })();

  bootRequest = bootRequest.finally(() => {
    bootRequest = null;
  });

  return bootRequest;
}

/**
 * The session.
 *
 * On load: a stored access token is used straight away, and if the API says it
 * has expired the httpOnly refresh cookie is exchanged for a new one. Only when
 * both fail is the visitor anonymous, so a reload keeps you signed in without
 * ever putting the refresh token in JavaScript.
 */
export function AuthProvider({ children }) {
  primeStoredToken();

  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  const apply = useCallback((result) => {
    setAccessToken(result.accessToken);
    storeSession(result);
    setUser(result.user);
    setStatus('signed-in');
    return result.user;
  }, []);

  const forget = useCallback(() => {
    setAccessToken(null);
    clearStoredSession();
    setUser(null);
    setStatus('anonymous');
  }, []);

  useEffect(() => {
    let alive = true;

    bootSession()
      .then((result) => {
        // A null result is "there is nothing to restore", not a failure: the
        // visitor is anonymous and no request was made.
        if (!alive) return;
        if (result) apply(result);
        else setStatus('anonymous');
      })
      .catch(() => {
        if (alive) forget();
      });

    return () => {
      alive = false;
    };
  }, [apply, forget]);

  const signIn = useCallback(
    async (email, password) =>
      apply(
        await request('/api/v1/auth/login', {
          method: 'POST',
          auth: false,
          body: { email, password },
        }),
      ),
    [apply],
  );

  const registerUser = useCallback(
    async (name, email, password) =>
      apply(
        await request('/api/v1/auth/register', {
          method: 'POST',
          auth: false,
          body: { name, email, password },
        }),
      ),
    [apply],
  );

  const signInWithGoogle = useCallback(
    async (idToken) =>
      apply(
        await request('/api/v1/auth/google', { method: 'POST', auth: false, body: { idToken } }),
      ),
    [apply],
  );

  const signOut = useCallback(async () => {
    try {
      await request('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      /* the cookie is cleared server-side; a failure here must not trap the user */
    }
    forget();
  }, [forget]);

  const value = useMemo(
    () => ({
      user,
      status,
      isSignedIn: status === 'signed-in',
      signIn,
      registerUser,
      signInWithGoogle,
      signOut,
    }),
    [user, status, signIn, registerUser, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
