import mongoose from 'mongoose';

import {
  EMAIL_STATUS,
  EMAIL_STATUS_VALUES,
  NOTIFICATION_TYPE_VALUES,
} from './notification.types.js';

/**
 * One thing the customer should be told, in their own inbox on the site.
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
    // The address the email goes to, snapshotted at the moment of the event.
    recipientEmail: { type: String, required: true, trim: true, lowercase: true },
    type: { type: String, enum: NOTIFICATION_TYPE_VALUES, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      index: true,
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store' },
    data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    readAt: { type: Date, default: null },
    email: {
      type: String,
      enum: EMAIL_STATUS_VALUES,
      required: true,
      default: EMAIL_STATUS.PENDING,
    },
    emailedAt: { type: Date },
    emailError: { type: String, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1 });

export const Notification =
  mongoose.models.Notification ?? mongoose.model('Notification', notificationSchema);
