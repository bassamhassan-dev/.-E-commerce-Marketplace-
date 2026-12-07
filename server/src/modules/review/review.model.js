import mongoose from 'mongoose';

import { REVIEW_STATUS, REVIEW_STATUS_VALUES } from './review.states.js';

export const MAX_REVIEW_COMMENT = 1000;

/**
 * A review is the buyer's verdict on one order: a rating and a comment, left
 * after the parcel arrived. It hangs off the order, not off an order line, so a
 * basket with several items is rated once - which is what the customer is asked
 * to do - and the review never depends on a line id that can change shape.
 *
 * The order number, the item count and the stores are snapshotted here for the
 * same reason the order snapshots them: the review says what arrived, and a
 * later rename must not rewrite it. `stores` is what will let a seller see the
 * ratings of orders that included them, once that surface exists.
 */
const reviewSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: MAX_REVIEW_COMMENT },
    orderNumber: { type: String, required: true, trim: true },
    itemsCount: { type: Number, required: true, min: 0 },
    stores: { type: [mongoose.Schema.Types.ObjectId], ref: 'Store', default: [], index: true },
    storeNames: { type: [String], default: [] },
    status: {
      type: String,
      enum: REVIEW_STATUS_VALUES,
      required: true,
      default: REVIEW_STATUS.PUBLISHED,
      index: true,
    },
    // Ready for the admin surface that comes later: a hidden review keeps who
    // hid it and why, and is restored by clearing these, never by deleting.
    hiddenReason: { type: String, maxlength: 500 },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hiddenAt: { type: Date },
    editedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

// One buyer, one verdict per order. A second POST is a conflict, not a second
// review; the buyer edits theirs instead.
reviewSchema.index({ customer: 1, order: 1 }, { unique: true });
reviewSchema.index({ customer: 1, createdAt: -1 });
reviewSchema.index({ order: 1, status: 1 });

export const Review = mongoose.models.Review ?? mongoose.model('Review', reviewSchema);
