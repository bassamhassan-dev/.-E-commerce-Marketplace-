import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { ApiError, request, setAccessToken } from '../lib/api';
import { clearStoredSession, readStoredSession, storeSession } from '../lib/session';

const AuthContext = createContext(null);

/**
 * The session.
 *
 * On load: a stored access token is used straight away, and if the API says it
 * has expired the httpOnly refresh cookie is exchanged for a new one. Only when
 * both fail is the visitor anonymous, so a reload keeps you signed in without
 * ever putting the refresh token in JavaScript.
 */
export function AuthProvider({ children }) {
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

    (async () => {
      const stored = readStoredSession();
      if (stored) setAccessToken(stored.accessToken);

      if (stored) {
        try {
          const me = await request('/api/v1/auth/me');
          if (!alive) return;
          setUser(me.user);
          setStatus('signed-in');
          storeSession({ accessToken: stored.accessToken, expiresIn: stored.expiresIn, user: me.user });
          return;
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 401) {
            if (alive) forget();
            return;
          }
        }
      }

      try {
        const refreshed = await request('/api/v1/auth/refresh', { method: 'POST', auth: false });
        if (!alive) return;
        apply(refreshed);
      } catch {
        if (alive) forget();
      }
    })();

    return () => {
      alive = false;
    };
  }, [apply, forget]);

  const signIn = useCallback(
    async (email, password) => apply(await request('/api/v1/auth/login', { method: 'POST', auth: false, body: { email, password } })),
    [apply],
  );

  const registerUser = useCallback(
    async (name, email, password) =>
      apply(await request('/api/v1/auth/register', { method: 'POST', auth: false, body: { name, email, password } })),
    [apply],
  );

  const signInWithGoogle = useCallback(
    async (idToken) => apply(await request('/api/v1/auth/google', { method: 'POST', auth: false, body: { idToken } })),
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
    () => ({ user, status, isSignedIn: status === 'signed-in', signIn, registerUser, signInWithGoogle, signOut }),
    [user, status, signIn, registerUser, signInWithGoogle, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
