/**
 * The notification's push channel.
 *
 * It rides the socket the chat already opened: the same connection, the same
 * per-account room, a second event name. A bell that asks the server every
 * minute is a bell that is wrong for up to a minute, and the socket is already
 * there and already authenticated.
 *
 * Nothing here knows about a socket until one is attached, so a test or a
 * script that never opens one calls into a no-op and the REST answers stay the
 * whole truth.
 */
const userRoom = (id) => `user:${id}`;

export function createNotificationEvents({ logger } = {}) {
  let io = null;

  return {
    userRoom,

    attach(server) {
      io = server;
      logger?.info?.('notification events attached to the socket gateway');
    },

    detach() {
      io = null;
    },

    get attached() {
      return Boolean(io);
    },

    /**
     * One person's row landed, and here is their own unread count beside it.
     *
     * The count is read from the rows themselves, never guessed: a badge that
     * disagrees with the list it stands for is worse than no badge.
     */
    notify({ userId, notification = null, unread }) {
      if (!io || !userId) return;

      io.to(userRoom(String(userId))).emit('notification:new', {
        notification,
        unread,
      });
    },
  };
}
