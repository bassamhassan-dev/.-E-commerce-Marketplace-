import mongoose from 'mongoose';

export const MESSAGE_KIND = Object.freeze({
  TEXT: 'text',
  IMAGE: 'image',
});

export const MESSAGE_KIND_VALUES = Object.freeze(Object.values(MESSAGE_KIND));

export const MAX_MESSAGE_BODY = 2000;

/**
 * One message: text, or one image that may carry a caption in the same row.
 * A send with neither is refused, and an image without a caption is the
 * ordinary case, so `body` stays optional.
 *
 * `readAt` is the whole delivery state the sender needs. It is set once, when
 * the other side opens the thread, so the tick goes from one to two and never
 * back. There is no "delivered" state of its own: a row that exists has
 * reached the server, which is what one tick means.
 */
const imageSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, trim: true, maxlength: 200 },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
  },
  { _id: false },
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: MESSAGE_KIND_VALUES, required: true, default: MESSAGE_KIND.TEXT },
    body: { type: String, trim: true, maxlength: MAX_MESSAGE_BODY },
    image: { type: imageSchema, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

messageSchema.index({ conversation: 1, _id: -1 });

export const Message = mongoose.models.Message ?? mongoose.model('Message', messageSchema);
