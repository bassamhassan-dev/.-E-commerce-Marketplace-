import { beforeEach, describe, expect, it, vi } from 'vitest';

const io = vi.fn();

vi.mock('socket.io-client', () => ({ io }));
vi.mock('../lib/api', () => ({
  API_BASE: 'http://api',
  getAccessToken: vi.fn(),
  request: vi.fn(),
}));

const api = await import('../lib/api');

/** A fresh module each time: the socket lives in the module's own scope. */
async function freshModule() {
  vi.resetModules();
  return import('./chatSocket');
}

function fakeSocket() {
  const handlers = {};
  return {
    connected: false,
    auth: null,
    connect: vi.fn(),
    on: vi.fn((event, handler) => {
      handlers[event] = handler;
    }),
    close: vi.fn(),
    handlers,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  api.getAccessToken.mockReturnValue(null);
});

describe('the chat socket', () => {
  it('opens nothing when there is no session to open it with', async () => {
    const socketModule = await freshModule();

    expect(socketModule.openChatSocket()).toBeNull();
    expect(io).not.toHaveBeenCalled();
  });

  it('opens one socket with the access token, and reuses it afterwards', async () => {
    const socket = fakeSocket();
    io.mockReturnValue(socket);
    api.getAccessToken.mockReturnValue('token-1');
    const socketModule = await freshModule();

    expect(socketModule.openChatSocket()).toBe(socket);
    expect(io).toHaveBeenCalledTimes(1);
    expect(io).toHaveBeenCalledWith('http://api', {
      auth: { token: 'token-1' },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
    });
    expect(socketModule.chatSocket()).toBe(socket);

    expect(socketModule.openChatSocket()).toBe(socket);
    expect(io).toHaveBeenCalledTimes(1);
  });

  it('hands a refreshed token to the live socket, and reconnects a dropped one', async () => {
    const socket = fakeSocket();
    io.mockReturnValue(socket);
    api.getAccessToken.mockReturnValue('token-1');
    const socketModule = await freshModule();
    socketModule.openChatSocket();
    socket.connected = true;

    api.getAccessToken.mockReturnValue('token-2');
    socketModule.openChatSocket();
    expect(socket.auth).toEqual({ token: 'token-2' });
    expect(socket.connect).not.toHaveBeenCalled();

    socket.connected = false;
    socketModule.openChatSocket();
    expect(socket.connect).toHaveBeenCalled();
  });

  it('refreshes the token after a refused reconnect, and gives up quietly when it cannot', async () => {
    const socket = fakeSocket();
    io.mockReturnValue(socket);
    api.getAccessToken.mockReturnValue('token-1');
    const socketModule = await freshModule();
    socketModule.openChatSocket();

    api.request.mockResolvedValue({ unread: 1 });
    api.getAccessToken.mockReturnValue('token-2');
    socket.handlers.connect_error({ message: 'UNAUTHENTICATED' });
    await vi.waitFor(() => expect(socket.connect).toHaveBeenCalled());
    expect(socket.auth).toEqual({ token: 'token-2' });

    socket.connect.mockClear();
    api.request.mockRejectedValue(new Error('offline'));
    socket.handlers.connect_error({ message: 'UNAUTHENTICATED' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it('leaves every other connection error to the socket library', async () => {
    const socket = fakeSocket();
    io.mockReturnValue(socket);
    api.getAccessToken.mockReturnValue('token-1');
    const socketModule = await freshModule();
    socketModule.openChatSocket();

    socket.handlers.connect_error({ message: 'TRANSPORT ERROR' });
    socket.handlers.connect_error(undefined);
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(api.request).not.toHaveBeenCalled();
  });

  it('closes the socket, and forgets it so the next call opens a fresh one', async () => {
    const socket = fakeSocket();
    io.mockReturnValue(socket);
    api.getAccessToken.mockReturnValue('token-1');
    const socketModule = await freshModule();
    socketModule.openChatSocket();

    socketModule.closeChatSocket();
    expect(socket.close).toHaveBeenCalled();
    expect(socketModule.chatSocket()).toBeNull();

    expect(() => socketModule.closeChatSocket()).not.toThrow();
    expect(socket.close).toHaveBeenCalledTimes(1);
  });
});
