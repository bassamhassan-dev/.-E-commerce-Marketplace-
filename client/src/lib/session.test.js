import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearStoredSession,
  hasProbed,
  markProbed,
  mayHaveSession,
  readStoredSession,
  storeSession,
} from './session';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('the stored session', () => {
  it('knows nothing about a visitor who never signed in', () => {
    expect(mayHaveSession()).toBe(false);
    expect(readStoredSession()).toBeNull();
  });

  it('remembers a sign-in, and forgets it on sign-out', () => {
    storeSession({ accessToken: 't', expiresIn: 900, user: { id: 'u1' } });

    expect(mayHaveSession()).toBe(true);
    expect(readStoredSession()).toEqual({ accessToken: 't', expiresIn: 900, user: { id: 'u1' } });

    clearStoredSession();
    expect(mayHaveSession()).toBe(false);
    expect(readStoredSession()).toBeNull();
  });

  it('ignores a stored value that is not a session', () => {
    window.localStorage.setItem('dokkan-session-v1', '{"accessToken":5}');
    expect(readStoredSession()).toBeNull();

    window.localStorage.setItem('dokkan-session-v1', 'not json');
    expect(readStoredSession()).toBeNull();
  });

  it('asks the API who it is once per tab', () => {
    expect(hasProbed()).toBe(false);
    markProbed();
    expect(hasProbed()).toBe(true);
  });
});
