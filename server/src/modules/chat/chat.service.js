import { AppError } from '../../shared/errors/app-error.js';
import { Store } from '../seller/store.model.js';
import { User } from '../user/user.model.js';
import { Conversation, MAX_PREVIEW } from './chat.conversation.model.js';
import { MESSAGE_KIND, Message } from './chat.message.model.js';

function idOf(value) {
  return value == null ? null : String(value._id ?? value);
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
export function createChatService({ imageStorage }) {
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

    const message = await Message.create({
      conversation: conversation._id,
      sender: me,
      kind,
      body: kind === MESSAGE_KIND.TEXT ? input.body : undefined,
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
            body: kind === MESSAGE_KIND.TEXT ? String(input.body).slice(0, MAX_PREVIEW) : '',
            sender: me,
            at: message.createdAt,
          },
          lastMessageAt: message.createdAt,
        },
        $inc: { 'participants.$[peer].unread': 1 },
      },
      { arrayFilters: [{ 'peer.user': peer.user?._id ?? peer.user }], new: true },
    );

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

  return { load, start, list, messages, send, markRead, unreadTotal, imageSignature };
}
