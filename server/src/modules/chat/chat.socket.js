import { Server } from 'socket.io';

import { verifyAccessToken } from '../auth/auth.tokens.js';
import { User } from '../user/user.model.js';

/** The same path the client's socket.io-client uses by default. */
export const SOCKET_PATH = '/socket.io';

/**
 * The chat socket.
 *
 * The handshake carries the access token the REST API already issued, and it is
 * checked the same way: signature, issuer, token type, then the account itself.
 * A token is good for fifteen minutes, so the account is looked up once at the
 * handshake; a suspension that lands mid-connection is caught by the next REST
 * call the client makes, and by the reconnect that follows.
 *
 * Rooms are how delivery is scoped. Every socket joins its own account's room
 * at connection, which is where badges and list changes go. A conversation
 * room is joined only after the service confirms the account is a participant,
 * so a guessed conversation id gets nothing.
 */
export function attachChatSocket({ server, config, logger, service, events, notificationEvents = null }) {
  const io = new Server(server, {
    path: SOCKET_PATH,
    // The app's own origins, the same list the REST API allows.
    cors: { origin: config.cors.origins, credentials: true },
    // The client bundle is served by the client app, not by this server.
    serveClient: false,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token ?? '';
      const payload = verifyAccessToken(token, config);
      const user = await User.findById(payload.sub);

      if (!user) return next(new Error('UNAUTHENTICATED'));
      if (user.deletedAt) return next(new Error('ACCOUNT_DELETED'));
      if (user.status === 'suspended') return next(new Error('ACCOUNT_SUSPENDED'));

      socket.data.userId = String(user._id);

      return next();
    } catch {
      // A bad or expired token is not a reason to say which part failed.
      return next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    socket.join(events.userRoom(userId));

    socket.on('chat:open', async (payload, ack) => {
      const conversationId = String(payload?.conversationId ?? '');

      try {
        // The id, not a user object: the service reads it with its own id helper.
        await service.load({ user: userId, conversationId });
        socket.join(events.conversationRoom(conversationId));
        ack?.({ ok: true });
      } catch (error) {
        ack?.({ ok: false, error: error?.code ?? 'NOT_FOUND' });
      }
    });

    socket.on('chat:close', (payload) => {
      const conversationId = String(payload?.conversationId ?? '');
      if (conversationId) socket.leave(events.conversationRoom(conversationId));
    });
  });

  events.attach(io);
  // The bell rides the same connection and the same per-account room, under its
  // own event name: one socket for the whole app, not a second one for badges.
  notificationEvents?.attach(io);
  logger.info({ path: SOCKET_PATH }, 'chat socket gateway listening');

  return io;
}
