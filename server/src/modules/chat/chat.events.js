/**
 * The chat's realtime bus.
 *
 * The REST handlers say what happened; the socket gateway is what carries it.
 * Nothing here knows about a socket until one is attached, so a test or a
 * script that never opens one calls into a no-op and the REST answers stay the
 * whole truth.
 */
const conversationRoom = (id) => `conversation:${id}`;
const userRoom = (id) => `user:${id}`;

export function createChatEvents({ logger } = {}) {
  let io = null;

  function emit(room, event, payload) {
    if (!io) return;
    io.to(room).emit(event, payload);
  }

  return {
    conversationRoom,
    userRoom,

    attach(server) {
      io = server;
      logger?.info?.('chat events attached to the socket gateway');
    },

    detach() {
      io = null;
    },

    get attached() {
      return Boolean(io);
    },

    /**
     * A message landed. The open thread gets the message itself, and each side
     * gets its own unread number in its own room, so a badge moves without a
     * request and one person's count is never shown to the other.
     */
    messageSent({ conversationId, message, participants }) {
      emit(conversationRoom(conversationId), 'chat:message', {
        conversationId: String(conversationId),
        message,
      });

      for (const side of participants) {
        emit(userRoom(side.user), 'chat:inbox', {
          conversationId: String(conversationId),
          lastMessage: message,
          unread: side.unread,
        });
      }
    },

    /** Someone opened the thread: the other side's two ticks turn to seen. */
    read({ conversationId, readerId, readAt, unread }) {
      emit(conversationRoom(conversationId), 'chat:read', {
        conversationId: String(conversationId),
        readerId: String(readerId),
        readAt: readAt.toISOString(),
      });

      emit(userRoom(readerId), 'chat:inbox', {
        conversationId: String(conversationId),
        unread,
      });
    },

    /**
     * A photo was taken back. The open thread drops the bubble, and both lists
     * refresh: the preview may have been that message, so it cannot be guessed.
     */
    messageDeleted({ conversationId, messageId, participants }) {
      const payload = { conversationId: String(conversationId), messageId: String(messageId) };

      emit(conversationRoom(conversationId), 'chat:deleted', payload);

      for (const userId of participants) {
        emit(userRoom(userId), 'chat:deleted', payload);
      }
    },

    /** A thread exists now: both lists can show it before anyone types. */
    started({ conversationId, participants }) {
      for (const userId of participants) {
        emit(userRoom(userId), 'chat:started', { conversationId: String(conversationId) });
      }
    },
  };
}
