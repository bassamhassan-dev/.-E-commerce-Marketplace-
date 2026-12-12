import { AppError } from '../../shared/errors/app-error.js';
import { Store } from '../seller/store.model.js';
import { User } from '../user/user.model.js';
import { Conversation, MAX_PREVIEW } from './chat.conversation.model.js';
import { MESSAGE_KIND, Message } from './chat.message.model.js';

function idOf(value) {
  return value == null ? null : String(value._id ?? value);
}

/** The public id inside a Cloudinary delivery URL, for a row that has only the URL. */
function publicIdFromUrl(url) {
  const match = /\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-z0-9]+)?$/i.exec(String(url ?? ''));
  return match ? match[1] : null;
}

/** Both accounts, sorted: one row per pair, whichever side started it. */
function pairKey(first, second) {
  return [String(first), String(second)].sort().join(':');
}

/**
 * The buyer-seller conversation.
 *
 * A conversation is a pair of accounts, not a room: the key is the two ids
 * sorted, so a buyer writing from a product page and the seller replying land
 * in the same row instead of two threads that never meet.
 *
 * Unread is kept on the row and moved with one atomic increment, so a send is
 * a write and a half rather than a count over every message. Reading a thread
 * is what clears it, on the same row, in the same step that marks the other
 * side's messages read.
 */
export function createChatService({ imageStorage, notifier = null }) {
  /** The thread, from the caller's side, or a 404 that says nothing about it. */
  async function load({ user, conversationId }) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      'participants.user': idOf(user),
    })
      .populate('participants.user', 'name role')
      .populate('store', 'name slug');

    if (!conversation) throw new AppError('NOT_FOUND', 'Conversation not found');

    return conversation;
  }

  function peerSide(conversation, viewerId) {
    const me = String(viewerId);
    const other = conversation.participants.find((side) => idOf(side.user) !== me);

    if (!other) throw new AppError('NOT_FOUND', 'Conversation not found');

    return other;
  }

  /**
   * Start a conversation, or hand back the one that already exists.
   *
   * The store's address is what the product page knows, and the store is what
   * tells us which account answers it: a buyer should never have to be told a
   * seller's account id to send them a question.
   */
  async function start({ user, input }) {
    const me = idOf(user);
    let peerId;
    let store = null;

    if (input.storeSlug) {
      store = await Store.findOne({ slug: input.storeSlug }).select('owner name slug');
      if (!store) throw new AppError('NOT_FOUND', 'Store not found');
      peerId = idOf(store.owner);
    } else {
      const peer = await User.findById(input.userId).select('name role');
      if (!peer) throw new AppError('NOT_FOUND', 'This account does not exist');
      peerId = idOf(peer);
    }

    if (peerId === me) {
      throw new AppError('CHAT_SELF_MESSAGE', 'This is your own account');
    }

    const key = pairKey(me, peerId);
    let conversation = await Conversation.findOne({ key });

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          key,
          participants: [{ user: me }, { user: peerId }],
          store: store?._id ?? null,
        });
      } catch (error) {
        // Two people opening the same thread at the same moment: the unique key
        // decides, and the loser reads the row the winner wrote.
        if (error?.code === 11000) conversation = await Conversation.findOne({ key });
        else throw error;
      }
    } else if (!conversation.store && store) {
      conversation.store = store._id;
      await conversation.save();
    }

    if (!conversation) throw new AppError('NOT_FOUND', 'Conversation not found');

    return load({ user, conversationId: conversation._id });
  }

  /** The caller's threads, the one with something new in it first. */
  async function list({ user, page, limit }) {
    const filter = { 'participants.user': idOf(user) };

    const [conversations, total] = await Promise.all([
      Conversation.find(filter)
        .sort({ lastMessageAt: -1, updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('participants.user', 'name role')
        .populate('store', 'name slug'),
      Conversation.countDocuments(filter),
    ]);

    return { conversations, total };
  }

  /**
   * One page of the thread, oldest first, so the screen can append.
   *
   * `after` is the poll: everything newer than the last message on screen.
   * `before` is "show me older", from the top of the thread. The cursor is the
   * message id, which sorts by creation time on its own.
   */
  async function messages({ user, conversationId, query }) {
    const conversation = await load({ user, conversationId });
    const filter = { conversation: conversation._id };

    if (query.after) filter._id = { $gt: query.after };
    if (query.before) filter._id = { $lt: query.before };

    const ascending = Boolean(query.after) || Boolean(query.before);
    const rows = await Message.find(filter)
      .sort({ _id: ascending ? 1 : -1 })
      .limit(query.limit + 1);

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;

    return {
      conversation,
      messages: ascending ? page : [...page].reverse(),
      hasMore,
    };
  }

  /** A message, and the two counters it moves: the preview and the other side's unread. */
  async function send({ user, conversationId, input }) {
    const conversation = await load({ user, conversationId });
    const me = idOf(user);
    const peer = peerSide(conversation, me);
    const kind = input.image ? MESSAGE_KIND.IMAGE : MESSAGE_KIND.TEXT;
    // A photo may carry a caption in the same row, so the bubble under it has
    // the words the person typed instead of a second message arriving after it.
    const text = input.body ? String(input.body) : undefined;

    const message = await Message.create({
      conversation: conversation._id,
      sender: me,
      kind,
      body: text,
      image: kind === MESSAGE_KIND.IMAGE ? input.image : null,
    });

    // The updated row comes back, not just an acknowledgement: the socket needs
    // each side's own unread number, and reading it from the write that moved
    // it is what keeps a badge from being a guess.
    const updated = await Conversation.findOneAndUpdate(
      { _id: conversation._id },
      {
        $set: {
          lastMessage: {
            kind,
            body: String(input.body ?? '').slice(0, MAX_PREVIEW),
            sender: me,
            at: message.createdAt,
          },
          lastMessageAt: message.createdAt,
        },
        $inc: { 'participants.$[peer].unread': 1 },
      },
      { arrayFilters: [{ 'peer.user': peer.user?._id ?? peer.user }], new: true },
    );

    // The other side is told where they will see it. The socket already moves
    // their badge; the row is what the bell reads when they were not looking.
    if (notifier) {
      const rows = await notifier.chatMessage({
        conversation: updated ?? conversation,
        message,
        recipient: idOf(peer.user),
        recipientRole: peer.user?.role === 'seller' ? 'seller' : 'customer',
        senderName: user?.name ?? null,
      });
      notifier.dispatchAfterCommit(rows);
    }

    return { message, conversation: updated ?? conversation };
  }

  /**
   * A sender taking back a photo they sent.
   *
   * The bubble and the file go together or not at all: Cloudinary is asked to
   * destroy the asset first, with the server's own secret, and the row is
   * removed only once that worked. A thread that says the photo is gone while
   * the file is still fetchable is worse than a photo that would not delete, so
   * a failed destroy leaves the message where it is and says so.
   */
  async function removeMessage({ user, conversationId, messageId }) {
    const conversation = await load({ user, conversationId });
    const me = idOf(user);

    const message = await Message.findOne({ _id: messageId, conversation: conversation._id });
    if (!message) throw new AppError('NOT_FOUND', 'Message not found');

    if (idOf(message.sender) !== me) {
      throw new AppError('NOT_RESOURCE_OWNER', 'Only the sender can take a photo back');
    }

    if (message.kind !== MESSAGE_KIND.IMAGE) {
      throw new AppError('CHAT_MESSAGE_NOT_AN_IMAGE');
    }

    // The id is stored when the upload is recorded. The URL is the fallback for
    // a row written before that field existed, so an old photo can still go.
    const publicId = message.image?.publicId || publicIdFromUrl(message.image?.url);
    const outcome = await imageStorage.destroy(publicId);

    if (!outcome.deleted) {
      throw new AppError('CHAT_IMAGE_DELETE_FAILED');
    }

    const wasUnread = !message.readAt;
    await Message.deleteOne({ _id: message._id });

    // The preview and the other side's counter live on the conversation row, so
    // both are moved here rather than left pointing at a message that is gone.
    const newest = await Message.findOne({ conversation: conversation._id }).sort({ _id: -1 });
    const updated = await Conversation.findByIdAndUpdate(
      conversation._id,
      {
        $set: {
          lastMessage: newest
            ? {
                kind: newest.kind,
                body: String(newest.body ?? '').slice(0, MAX_PREVIEW),
                sender: newest.sender,
                at: newest.createdAt,
              }
            : null,
          lastMessageAt: newest ? newest.createdAt : conversation.createdAt,
        },
      },
      { new: true },
    );

    if (wasUnread) {
      const peer = peerSide(conversation, me);
      await Conversation.updateOne(
        { _id: conversation._id, 'participants.user': peer.user?._id ?? peer.user },
        { $inc: { 'participants.$.unread': -1 } },
      );
    }

    return { message, conversation: updated ?? conversation };
  }

  /**
   * Opening the thread: the other side's messages are read, and the caller's
   * own counter goes to zero. Both happen in one call because they are the same
   * act, and a screen that showed the messages without clearing the badge would
   * be lying about what the person just did.
   */
  async function markRead({ user, conversationId }) {
    const conversation = await load({ user, conversationId });
    const me = idOf(user);
    const now = new Date();

    const result = await Message.updateMany(
      { conversation: conversation._id, sender: { $ne: me }, readAt: null },
      { $set: { readAt: now } },
    );

    await Conversation.updateOne(
      { _id: conversation._id, 'participants.user': me },
      { $set: { 'participants.$.unread': 0, 'participants.$.lastReadAt': now } },
    );

    // Opening the thread is what clears the chat row standing for it, so the
    // bell and the thread agree the moment the thread is read.
    if (notifier) {
      await notifier.markConversationRead({ user: me, conversationId: conversation._id });
    }

    return { read: result.modifiedCount ?? 0, readAt: now };
  }

  /** The badge: one number for every thread the caller has not opened. */
  async function unreadTotal({ user }) {
    const me = String(idOf(user));
    const rows = await Conversation.find({ 'participants.user': me }).select('participants');

    return rows.reduce((total, row) => {
      const mine = row.participants.find((side) => String(side.user) === me);

      return total + (mine?.unread ?? 0);
    }, 0);
  }

  /**
   * The signed upload for a photo in this thread. Same rule as product images:
   * the bytes go from the browser to Cloudinary, the API never sees them, and
   * the signature is scoped to this conversation's folder.
   */
  async function imageSignature({ user, conversationId }) {
    const conversation = await load({ user, conversationId });

    return imageStorage.signUpload({ folder: `marketplace/chat/${conversation._id}` });
  }

  return {
    load,
    start,
    list,
    messages,
    send,
    removeMessage,
    markRead,
    unreadTotal,
    imageSignature,
  };
}
