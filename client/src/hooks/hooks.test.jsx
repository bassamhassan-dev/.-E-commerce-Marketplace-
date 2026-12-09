import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/account', () => ({ loadBadges: vi.fn() }));
vi.mock('../api/chat', () => ({ loadUnreadTotal: vi.fn() }));
vi.mock('../api/chatSocket', () => ({ openChatSocket: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

const account = await import('../api/account');
const chat = await import('../api/chat');
const socketModule = await import('../api/chatSocket');
const { useAuth } = await import('../context/AuthContext');
const { useBadges } = await import('./useBadges');
const { useChatUnread } = await import('./useChatUnread');
const { useLockBodyScroll } = await import('./useLockBodyScroll');
const { useReducedMotion } = await import('./useReducedMotion');

function fakeSocket() {
  const listeners = {};
  return {
    on: vi.fn((event, handler) => {
      (listeners[event] ||= []).push(handler);
    }),
    off: vi.fn((event, handler) => {
      listeners[event] = (listeners[event] || []).filter((row) => row !== handler);
    }),
    emitLocal(event, payload) {
      for (const handler of listeners[event] || []) handler(payload);
    },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({ isSignedIn: true, user: { role: 'seller' } });
  account.loadBadges.mockResolvedValue({ notifications: 2, messages: 1, ordersToConfirm: 3 });
  chat.loadUnreadTotal.mockResolvedValue(4);
});

afterEach(() => vi.unstubAllGlobals());

describe('the bell and the rail counters', () => {
  it('reads the counters once, and keeps the role it was given', async () => {
    socketModule.openChatSocket.mockReturnValue(null);
    const { result } = renderHook(() => useBadges());

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.badges).toEqual({ notifications: 2, messages: 1, ordersToConfirm: 3 });
    expect(result.current.role).toBe('seller');
  });

  it('counts nothing at all for a visitor who is not signed in', async () => {
    useAuth.mockReturnValue({ isSignedIn: false, user: null });
    const { result } = renderHook(() => useBadges());

    expect(result.current.badges).toEqual({ notifications: 0, messages: 0 });
    expect(result.current.loaded).toBe(false);
    expect(result.current.role).toBeNull();
    expect(account.loadBadges).not.toHaveBeenCalled();
    expect(socketModule.openChatSocket).not.toHaveBeenCalled();
  });

  it('takes the pushed number straight from the event, then re-reads the rest', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { result } = renderHook(() => useBadges());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    account.loadBadges.mockResolvedValue({ notifications: 9, messages: 1, ordersToConfirm: 5 });
    act(() => socket.emitLocal('notification:new', { unread: 9 }));

    expect(result.current.badges.notifications).toBe(9);
    await waitFor(() => expect(result.current.badges.ordersToConfirm).toBe(5));
    expect(account.loadBadges).toHaveBeenCalledTimes(2);
  });

  it('moves the message count on its own without re-reading', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { result } = renderHook(() => useBadges());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => socket.emitLocal('chat:inbox', { unread: 7 }));
    expect(result.current.badges.messages).toBe(7);
    expect(account.loadBadges).toHaveBeenCalledTimes(1);
  });

  it('ignores an event that carries no number', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { result } = renderHook(() => useBadges());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => socket.emitLocal('chat:inbox', {}));
    act(() => socket.emitLocal('notification:new', undefined));
    expect(result.current.badges).toEqual({ notifications: 2, messages: 1, ordersToConfirm: 3 });
  });

  it('re-reads when the tab comes back, when the socket connects, and when the app says so', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    renderHook(() => useBadges());
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(1));

    act(() => socket.emitLocal('connect'));
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(2));

    act(() => window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(3));

    act(() => window.dispatchEvent(new Event('dokkan:chat')));
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(4));

    act(() => window.dispatchEvent(new Event('dokkan:notifications')));
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(5));
  });

  it('keeps the last number it had when a read fails', async () => {
    socketModule.openChatSocket.mockReturnValue(null);
    const { result } = renderHook(() => useBadges());
    await waitFor(() => expect(result.current.loaded).toBe(true));

    account.loadBadges.mockRejectedValue(new Error('down'));
    act(() => result.current.refresh());
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(result.current.badges.notifications).toBe(2);
  });

  it('stops listening when it goes away', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { unmount } = renderHook(() => useBadges());
    await waitFor(() => expect(account.loadBadges).toHaveBeenCalledTimes(1));

    unmount();

    expect(socket.off).toHaveBeenCalledWith('notification:new', expect.any(Function));
    expect(socket.off).toHaveBeenCalledWith('chat:inbox', expect.any(Function));
    expect(socket.off).toHaveBeenCalledWith('connect', expect.any(Function));
    account.loadBadges.mockClear();
    act(() => window.dispatchEvent(new Event('focus')));
    expect(account.loadBadges).not.toHaveBeenCalled();
  });
});

describe('the unread messages badge', () => {
  it('reads the total once it knows who is signed in', async () => {
    socketModule.openChatSocket.mockReturnValue(null);
    const { result } = renderHook(() => useChatUnread());

    await waitFor(() => expect(result.current.unread).toBe(4));
  });

  it('is zero for a visitor, and asks for nothing', async () => {
    useAuth.mockReturnValue({ isSignedIn: false, user: null });
    const { result } = renderHook(() => useChatUnread());

    expect(result.current.unread).toBe(0);
    expect(chat.loadUnreadTotal).not.toHaveBeenCalled();
  });

  it('takes the pushed count, and re-reads on connect, focus and a read thread', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { result } = renderHook(() => useChatUnread());
    await waitFor(() => expect(result.current.unread).toBe(4));

    act(() => socket.emitLocal('chat:inbox', { unread: 11 }));
    expect(result.current.unread).toBe(11);

    chat.loadUnreadTotal.mockResolvedValue(0);
    act(() => window.dispatchEvent(new Event('dokkan:chat')));
    await waitFor(() => expect(result.current.unread).toBe(0));
    expect(chat.loadUnreadTotal).toHaveBeenCalledTimes(2);

    act(() => socket.emitLocal('connect'));
    await waitFor(() => expect(chat.loadUnreadTotal).toHaveBeenCalledTimes(3));

    act(() => window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(chat.loadUnreadTotal).toHaveBeenCalledTimes(4));
  });

  it('keeps the count it had when the read fails', async () => {
    socketModule.openChatSocket.mockReturnValue(null);
    const { result } = renderHook(() => useChatUnread());
    await waitFor(() => expect(result.current.unread).toBe(4));

    chat.loadUnreadTotal.mockRejectedValue(new Error('down'));
    act(() => result.current.refresh());
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(result.current.unread).toBe(4);
  });

  it('stops listening when it goes away', async () => {
    const socket = fakeSocket();
    socketModule.openChatSocket.mockReturnValue(socket);
    const { unmount } = renderHook(() => useChatUnread());
    await waitFor(() => expect(chat.loadUnreadTotal).toHaveBeenCalledTimes(1));

    unmount();

    expect(socket.off).toHaveBeenCalledWith('chat:inbox', expect.any(Function));
    expect(socket.off).toHaveBeenCalledWith('connect', expect.any(Function));
  });
});

describe('the page behind a drawer', () => {
  it('locks the scroll while it is open, and gives back what it found', () => {
    document.body.style.overflow = 'auto';
    const { rerender } = renderHook(({ locked }) => useLockBodyScroll(locked), {
      initialProps: { locked: true },
    });

    expect(document.body.style.overflow).toBe('hidden');

    rerender({ locked: false });
    expect(document.body.style.overflow).toBe('auto');
  });

  it('touches nothing while it is not open', () => {
    document.body.style.overflow = 'auto';
    renderHook(() => useLockBodyScroll(false));

    expect(document.body.style.overflow).toBe('auto');
  });
});

describe('the reduced motion preference', () => {
  it('follows the system setting while the page is open', () => {
    const listeners = {};
    const media = {
      matches: true,
      addEventListener: (event, handler) => {
        listeners[event] = handler;
      },
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', vi.fn(() => media));

    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);

    act(() => listeners.change({ matches: false }));
    expect(result.current).toBe(false);
  });
});
