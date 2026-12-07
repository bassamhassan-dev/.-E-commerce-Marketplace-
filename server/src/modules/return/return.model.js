import mongoose from 'mongoose';

import {
  REFUND_METHOD_VALUES,
  RETURN_REASON_VALUES,
  RETURN_STATUS,
  RETURN_STATUS_VALUES,
} from './return.states.js';

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: RETURN_STATUS_VALUES, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String },
    note: { type: String, maxlength: 500 },
    at: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false },
);

/**
 * One return per seller order, because the money side of it is one refund: the
 * buyer returns a parcel, the seller hands back what they collected for it.
 * Splitting it per item would need per-item refunds, which nothing in the
 * brief asks for yet.
 */
const refundSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: REFUND_METHOD_VALUES, required: true },
    reference: { type: String, trim: true, maxlength: 120 },
    proofNote: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    recordedAt: { type: Date },
    // Filled only when an admin has looked at the proof, which is also the
    // moment the mirror entry is posted.
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectedNote: { type: String, trim: true, maxlength: 500 },
    ledgerEntry: { type: mongoose.Schema.Types.ObjectId, ref: 'LedgerEntry' },
  },
  { _id: false },
);

const returnRequestSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      unique: true,
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: { type: String, enum: RETURN_REASON_VALUES, required: true },
    // Who pays the parcel coming back, frozen from the reason at the start.
    reverseShippingPaidBy: { type: String, enum: ['customer', 'seller'], required: true },
    note: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: RETURN_STATUS_VALUES,
      required: true,
      default: RETURN_STATUS.REQUESTED,
      index: true,
    },
    requestedAt: { type: Date, required: true, default: () => new Date() },
    // Every decision, who made it and why, in order.
    history: { type: [historySchema], default: [] },
    refund: { type: refundSchema },
  },
  { timestamps: true, versionKey: false },
);

returnRequestSchema.index({ store: 1, createdAt: -1 });
returnRequestSchema.index({ customer: 1, createdAt: -1 });

export const ReturnRequest =
  mongoose.models.ReturnRequest ?? mongoose.model('ReturnRequest', returnRequestSchema);
