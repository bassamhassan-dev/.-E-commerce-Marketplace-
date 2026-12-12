import mongoose from 'mongoose';

import {
  EMAIL_STATUS,
  EMAIL_STATUS_VALUES,
  NOTIFICATION_TYPE_VALUES,
  RECIPIENT_ROLE_VALUES,
} from './notification.types.js';

/**
 * One thing a person should be told, in their own inbox on the site.
 *
 * The same table carries every audience: the buyer's order and parcel steps,
 * the seller's own work (an order to confirm, a return to decide, stock running
 * out), and the admin's desk (an application, an escalation, a catalogue that
 * needs attention). One table, one bell, one count - a second notification
 * system beside it would drift from this one on the first quiet day.
 *
 * The status is kept in `data`, structured, not as a sentence: the client writes
 * the Arabic copy from the code, the way it writes every other user-facing
 * message from an error code, and the email is composed on the server from the
 * same fields.
 *
 * The email is a second delivery of the same fact, and its state is on the row:
 * a send that fails is a failed email, never a lost notification.
 */
const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Which panel the row is read in. The route a click lands on depends on it.
    recipientRole: { type: String, enum: RECIPIENT_ROLE_VALUES, required: true },
    // The address the email goes to, snapshotted at the moment of the event.
    // Only the buyer's rows carry one: everything else is in-app only.
    recipientEmail: { type: String, trim: true, lowercase: true, default: null },
    type: { type: String, enum: NOTIFICATION_TYPE_VALUES, required: true },

    /* The records the row is about, so a click can land on the exact one. */
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      default: null,
      index: true,
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', default: null },
    returnRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ReturnRequest', default: null },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'SellerProfile', default: null },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },

    data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    readAt: { type: Date, default: null },
    email: {
      type: String,
      enum: EMAIL_STATUS_VALUES,
      required: true,
      default: EMAIL_STATUS.NOT_REQUIRED,
    },
    emailedAt: { type: Date },
    emailError: { type: String, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1 });
/** One unread chat row per conversation per person, which is what coalescing asks. */
notificationSchema.index({ recipient: 1, type: 1, conversation: 1, readAt: 1 });

export const Notification =
  mongoose.models.Notification ?? mongoose.model('Notification', notificationSchema);
