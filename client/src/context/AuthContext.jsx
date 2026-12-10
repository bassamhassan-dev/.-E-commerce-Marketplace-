import { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, request, setAccessToken } from '../lib/api';
import {
  clearStoredSession,
  mayHaveSession,
  readStoredSession,
  storeSession,
} from '../lib/session';
import { SITE_SETTINGS_KEY } from '../lib/site-settings';

const AuthContext = createContext(null);

export const SESSION_KEY = ['session'];

/**
 * The stored token, in place before the first screen's effect runs.
 *
 * React runs a child's effect before its provider's, so a page that asks for
 * its data on mount used to call the API before the session had been restored
 * and read the 401 as an empty list: the checkout showed no saved address.
 * This is idempotent and never renews anything; the refresh happens in the
 * session read below.
 */
let primed = false;

function primeStoredToken() {
  if (primed) return;
  primed = true;

  const stored = readStoredSession();
  if (stored?.accessToken) setAccessToken(stored.accessToken);
}

/**
 * The boot exchange: who is signed in, if anyone.
 *
 * A stored access token is used straight away, and if the API says it has
 * expired the httpOnly refresh cookie is exchanged for a new one. Only when
 * both fail is the visitor anonymous, so a reload keeps you signed in without
 * ever putting the refresh token in JavaScript.
 *
 * This is one request for the whole tab. The cache holds it under one key, so
 * two mounts (React's double render, or a second surface on the same tab) join
 * the same read instead of both hitting `/auth/refresh`: the API rotates the
 * refresh token and treats a second use of the old one as a stolen session,
 * which would sign the visitor out for doing nothing wrong.
 */
async function readSession() {
  const stored = readStoredSession();
  if (stored) setAccessToken(stored.accessToken);

  /* A browser that has never signed in here has nothing to renew, so the boot
     exchange is skipped entirely: every signed-out visitor used to POST
     /auth/refresh and collect a 401 before the first product could be drawn.
     The marker that answers this is written on sign-in and cleared on sign-out
     (lib/session.js), so it costs no request of its own. */
  if (!stored && !mayHaveSession()) return null;

  let session = null;

  if (stored) {
    try {
      const me = await request('/api/v1/auth/me');
      session = { accessToken: stored.accessToken, expiresIn: stored.expiresIn, user: me.user };
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    }
  }

  // The refresh cookie is httpOnly, so nothing in the page can see whether one
  // is there: the only way to find out is to ask. A visitor who signed in on
  // another tab, or whose browser kept the cookie after the stored session was
  // cleared, is signed in as far as the API is concerned, and a reload has to
  // agree with it. One request, once per cold load.
  if (!session) {
    try {
      session = await request('/api/v1/auth/refresh', { method: 'POST', auth: false });
    } catch (error) {
      /* No cookie, or one the API will not renew: an anonymous visitor, not a
         broken page. */
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      return null;
    }
  }

  setAccessToken(session.accessToken);
  storeSession(session);

  return session;
}

/**
 * The session.
 *
 * The read is server state and lives in the cache. Signing in, registering and
 * the Google exchange all answer with the same row, so they write it straight
 * into the cache rather than setting a second copy of the user in this file.
 */
export function AuthProvider({ children }) {
  primeStoredToken();

  const queryClient = useQueryClient();

  const { data: session, isPending, isError } = useQuery({
    queryKey: SESSION_KEY,
    queryFn: readSession,
    // The session changes when someone signs in or out, and those are the only
    // two things that write it. Nothing to refetch in the background.
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const forget = useCallback(() => {
    setAccessToken(null);
    clearStoredSession();
    queryClient.setQueryData(SESSION_KEY, null);
    // Everything the signed-out account was looking at goes with it. The site's
    // own settings are the same for everyone, so they stay.
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== SITE_SETTINGS_KEY[0],
    });
  }, [queryClient]);

  // A read that failed is not a session: the stored token is no good, and the
  // visitor is anonymous.
  useEffect(() => {
    if (isError) forget();
  }, [isError, forget]);

  const adopt = useCallback(
    (result) => {
      setAccessToken(result.accessToken);
      storeSession(result);
      queryClient.setQueryData(SESSION_KEY, result);
      return result.user;
    },
    [queryClient],
  );

  const signIn = useCallback(
    async (email, password) =>
      adopt(
        await request('/api/v1/auth/login', {
          method: 'POST',
          auth: false,
          body: { email, password },
        }),
      ),
    [adopt],
  );

  const registerUser = useCallback(
    async (name, email, password) =>
      adopt(
        await request('/api/v1/auth/register', {
          method: 'POST',
          auth: false,
          body: { name, email, password },
        }),
      ),
    [adopt],
  );

  const signInWithGoogle = useCallback(
    async (idToken) =>
      adopt(await request('/api/v1/auth/google', { method: 'POST', auth: false, body: { idToken } })),
    [adopt],
  );

  const signOut = useCallback(async () => {
    /* The stored token goes first and the call is awaited after it. A logout
       that is slow, or that never answers, used to leave the session in
       localStorage until something else cleared it, which on a shared machine
       leaves the next person inside the account. The request keeps the token it
       started with, so the server can still revoke the session. */
    const pending = request('/api/v1/auth/logout', { method: 'POST' }).catch(() => {
      /* the cookie is cleared server-side; a failure here must not trap the user */
    });
    forget();
    await pending;
  }, [forget]);

  const user = (session && session.user) || null;
  const status = isPending ? 'loading' : session ? 'signed-in' : 'anonymous';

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
