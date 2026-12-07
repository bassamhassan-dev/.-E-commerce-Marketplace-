function idOf(value) {
  return value == null ? null : String(value._id ?? value);
}

/**
 * The conversation as one side sees it.
 *
 * `peer` is the other account, never "the buyer" or "the seller": the same row
 * is read from both ends, and each end sees the other person. The store rides
 * along because a customer's list should say the shop's name.
 */
export function serializeConversation(conversation, viewerId) {
  const me = String(viewerId);
  const sides = (conversation.participants ?? []).map((side) => ({
    side,
    id: idOf(side.user),
  }));
  const mine = sides.find((entry) => entry.id === me);
  const other = sides.find((entry) => entry.id !== me);
  const user = other?.side?.user;
  const store =
    conversation.store && conversation.store.name
      ? {
          id: idOf(conversation.store),
          name: conversation.store.name,
          slug: conversation.store.slug ?? null,
        }
      : null;

  return {
    id: String(conversation._id),
    peer: {
      id: user ? idOf(user) : null,
      name: user?.name ?? null,
      role: user?.role ?? null,
      store,
    },
    unread: mine?.side?.unread ?? 0,
    lastMessage: conversation.lastMessage?.at
      ? {
          kind: conversation.lastMessage.kind ?? 'text',
          body: conversation.lastMessage.body ?? null,
          at: conversation.lastMessage.at,
          mine: idOf(conversation.lastMessage.sender) === me,
        }
      : null,
    updatedAt: conversation.lastMessageAt ?? conversation.updatedAt,
  };
}

/**
 * One message as the wire carries it.
 *
 * The socket has no single viewer: the same payload goes to both sides of the
 * thread, so it says who sent it instead of answering "is it mine", and each
 * client decides that for itself.
 */
export function serializeRealtimeMessage(message) {
  return {
    id: String(message._id),
    conversationId: String(message.conversation),
    senderId: idOf(message.sender),
    kind: message.kind,
    body: message.body ?? null,
    image: message.image?.url
      ? {
          url: message.image.url,
          width: message.image.width ?? null,
          height: message.image.height ?? null,
        }
      : null,
    readAt: message.readAt ?? null,
    createdAt: message.createdAt,
  };
}

/**
 * One message as one side sees it. `read` is what turns the tick into two, and
 * `mine` is what puts the bubble on the right side of the thread.
 */
export function serializeMessage(message, viewerId) {
  const me = String(viewerId);

  return {
    id: String(message._id),
    kind: message.kind,
    body: message.body ?? null,
    image: message.image?.url
      ? {
          url: message.image.url,
          width: message.image.width ?? null,
          height: message.image.height ?? null,
        }
      : null,
    mine: idOf(message.sender) === me,
    read: Boolean(message.readAt),
    createdAt: message.createdAt,
  };
}
