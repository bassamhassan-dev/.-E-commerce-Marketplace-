import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual('../lib/api');
  return { ...actual, request: vi.fn() };
});

const { ApiError, request, getAccessToken, setAccessToken } = await import('../lib/api');
const { readStoredSession, storeSession } = await import('../lib/session');
const { AuthProvider, useAuth } = await import('./AuthContext');
const { SITE_SETTINGS_KEY } = await import('../lib/site-settings');

const USER = { id: 'u1', name: 'Bassam', role: 'customer' };
const SESSION = { accessToken: 'fresh', expiresIn: 900, user: USER };
const unauthorized = () => new ApiError('no', { status: 401, code: 'UNAUTHENTICATED' });

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );

  return { client, ...renderHook(() => useAuth(), { wrapper }) };
}

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
  setAccessToken(null);
});

describe('the session', () => {
  it('is anonymous without asking the API when this browser has never signed in', async () => {
    request.mockRejectedValue(unauthorized());

    const { result } = mount();
    expect(result.current.status).toBe('loading');

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(result.current.isSignedIn).toBe(false);
    /* No stored session and no sign-in marker means no cookie to renew: the
       boot exchange used to run anyway and collect a 401 on every cold load. */
    expect(request).not.toHaveBeenCalled();
  });

  it('asks for a renewal when this browser has signed in before, and stays anonymous when it is refused', async () => {
    window.localStorage.setItem('dokkan-has-session-v1', '1');
    request.mockRejectedValue(unauthorized());

    const { result } = mount();

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(request).toHaveBeenCalledWith('/api/v1/auth/refresh', { method: 'POST', auth: false });
    expect(request).not.toHaveBeenCalledWith('/api/v1/auth/me');
  });

  it('keeps a stored session whose token still works, without touching the refresh cookie', async () => {
    storeSession({ accessToken: 'stored', expiresIn: 900, user: USER });
    request.mockResolvedValue({ user: USER });

    const { result } = mount();

    await waitFor(() => expect(result.current.status).toBe('signed-in'));
    expect(result.current.user).toEqual(USER);
    expect(getAccessToken()).toBe('stored');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('/api/v1/auth/me');
  });

  it('exchanges the refresh cookie when the stored token has expired, and stores the new one', async () => {
    storeSession({ accessToken: 'old', expiresIn: 900, user: USER });
    request.mockImplementation(async (path) => {
      if (path === '/api/v1/auth/me') throw unauthorized();
      return SESSION;
    });

    const { result } = mount();

    await waitFor(() => expect(result.current.status).toBe('signed-in'));
    expect(getAccessToken()).toBe('fresh');
    expect(readStoredSession().accessToken).toBe('fresh');
  });

  it('treats a server failure on boot as signed out and forgets the stored token', async () => {
    storeSession({ accessToken: 'stored', expiresIn: 900, user: USER });
    request.mockRejectedValue(new ApiError('down', { status: 500, code: 'HTTP_500' }));

    const { result } = mount();

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    await waitFor(() => expect(readStoredSession()).toBeNull());
    expect(getAccessToken()).toBeNull();
  });

  it('signs in, registers and signs in with Google through the matching routes, and adopts the session', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('anonymous'));

    request.mockResolvedValue(SESSION);
    let user;
    await act(async () => {
      user = await result.current.signIn('a@b.co', 'pw');
    });

    expect(user).toEqual(USER);
    expect(request).toHaveBeenLastCalledWith('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: 'a@b.co', password: 'pw' },
    });
    await waitFor(() => expect(result.current.isSignedIn).toBe(true));
    expect(getAccessToken()).toBe('fresh');
    expect(readStoredSession().user).toEqual(USER);

    await act(async () => {
      await result.current.registerUser('N', 'n@b.co', 'pw');
    });
    expect(request).toHaveBeenLastCalledWith('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      body: { name: 'N', email: 'n@b.co', password: 'pw' },
    });

    await act(async () => {
      await result.current.signInWithGoogle('g-token');
    });
    expect(request).toHaveBeenLastCalledWith('/api/v1/auth/google', {
      method: 'POST',
      auth: false,
      body: { idToken: 'g-token' },
    });
  });

  it('leaves the visitor anonymous when sign-in is refused, and surfaces the server\'s code', async () => {
    const { result } = mount();
    await waitFor(() => expect(result.current.status).toBe('anonymous'));

    request.mockRejectedValue(new ApiError('bad', { status: 401, code: 'INVALID_CREDENTIALS' }));

    await act(async () => {
      await expect(result.current.signIn('a@b.co', 'wrong')).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    });
    expect(result.current.isSignedIn).toBe(false);
    expect(readStoredSession()).toBeNull();
  });

  it('signs out locally even when the logout call fails, and drops every cached read but the site settings', async () => {
    storeSession({ accessToken: 'stored', expiresIn: 900, user: USER });
    request.mockResolvedValueOnce({ user: USER });
    const { result, client } = mount();
    await waitFor(() => expect(result.current.status).toBe('signed-in'));

    client.setQueryData(['cart'], { items: [1] });
    client.setQueryData(SITE_SETTINGS_KEY, { announcement: 'x' });
    request.mockRejectedValue(new Error('network'));

    await act(async () => {
      await result.current.signOut();
    });

    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(getAccessToken()).toBeNull();
    expect(readStoredSession()).toBeNull();
    expect(client.getQueryData(['cart'])).toBeUndefined();
    expect(client.getQueryData(SITE_SETTINGS_KEY)).toEqual({ announcement: 'x' });
    expect(request).toHaveBeenCalledWith('/api/v1/auth/logout', { method: 'POST' });
  });

  it('refuses to be used outside its provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
    spy.mockRestore();
  });
});
