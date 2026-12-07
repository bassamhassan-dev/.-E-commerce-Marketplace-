import { io } from 'socket.io-client';

import { API_BASE, getAccessToken } from '../lib/api';
import { loadUnreadTotal } from './chat';

/**
 * The chat's push channel: one socket for the whole app.
 *
 * The token is the same access token the REST calls carry, sent on the
 * handshake. Nothing else is trusted: the server checks it, looks the account
 * up, and only then lets the connection join anything.
 *
 * The socket reconnects on its own after a drop. An access token lives fifteen
 * minutes, so a reconnect that lands after that is refused; the fix is to make
 * one ordinary REST call (which refreshes the token the way every other screen
 * does) and hand the new token to the live socket before trying again.
 */
let socket = null;

export function openChatSocket() {
  const token = getAccessToken();
  if (!token) return null;

  if (socket) {
    socket.auth = { token };
    if (!socket.connected) socket.connect();
    return socket;
  }

  socket = io(API_BASE, {
    auth: { token },
    // WebSocket first; the polling fallback covers a network that blocks it.
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
  });

  socket.on('connect_error', (error) => {
    if (error?.message !== 'UNAUTHENTICATED') return;

    loadUnreadTotal()
      .then(() => {
        socket.auth = { token: getAccessToken() };
        socket.connect();
      })
      .catch(() => {
        /* the next scheduled reconnect tries again */
      });
  });

  return socket;
}

export function chatSocket() {
  return socket;
}

export function closeChatSocket() {
  if (!socket) return;
  socket.close();
  socket = null;
}
