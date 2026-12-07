import mongoose from 'mongoose';

/** How much of the last message the list keeps, so the list is one read. */
export const MAX_PREVIEW = 140;

/**
 * One side of the conversation, with what that side has not read yet.
 *
 * Unread is stored here, not counted from messages on every read: the
 * conversation list and the header badge are then one query each, and a
 * message send is one atomic increment instead of a scan.
 */
const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    unread: { type: Number, default: 0, min: 0 },
    lastReadAt: { type: Date, default: null },
  },
  { _id: false },
);

const lastMessageSchema = new mongoose.Schema(
  {
    body: { type: String, maxlength: MAX_PREVIEW },
    kind: { type: String, enum: ['text', 'image'] },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date },
  },
  { _id: false },
);

/**
 * A conversation is a pair of accounts, not a room.
 *
 * `key` is the two user ids sorted and joined, so the same two people always
 * land in the same row whichever side started it and whichever screen they
 * came from. The store is kept beside it because a buyer's list reads better
 * with the shop's name on it than with the seller's account name.
 */
const conversationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    participants: {
      type: [participantSchema],
      validate: {
        validator: (value) => Array.isArray(value) && value.length === 2,
        message: 'A conversation has exactly two sides',
      },
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null },
    lastMessage: { type: lastMessageSchema, default: null },
    lastMessageAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

conversationSchema.index({ 'participants.user': 1, lastMessageAt: -1 });

export const Conversation =
  mongoose.models.Conversation ?? mongoose.model('Conversation', conversationSchema);
