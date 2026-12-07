import mongoose from 'mongoose';

import { TRACKING_STATUS_VALUES } from './tracking.states.js';

export const SHIPMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  FAILED: 'failed',
  RETURNED: 'returned',
  CANCELLED: 'cancelled',
});

export const SHIPMENT_STATUS_VALUES = Object.freeze(Object.values(SHIPMENT_STATUS));

/**
 * One shipment per seller order: each seller packs and sends their own parcel,
 * even when the buyer checked out once. The shipping fee is snapshotted here
 * for reconciliation with the courier; it is not part of the commission base.
 */
const shipmentSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    sellerOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SellerOrder',
      required: true,
      unique: true,
    },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    status: {
      type: String,
      enum: SHIPMENT_STATUS_VALUES,
      required: true,
      default: SHIPMENT_STATUS.PENDING,
      index: true,
    },
    governorate: { type: String, required: true },
    shippingFee: { type: Number, required: true, min: 0 },
    shippingCompany: { type: String, trim: true, maxlength: 80 },
    trackingNumber: { type: String, trim: true, maxlength: 60 },
    // Built from the store's pattern for the chosen courier, so the buyer gets
    // one link instead of a number to search for.
    trackingUrl: { type: String, trim: true, maxlength: 400 },
    // The parcel's own progress, kept apart from `status` above: `status` is
    // the order's view of the shipment, this is the courier's, and it never
    // moves money.
    trackingStatus: { type: String, enum: TRACKING_STATUS_VALUES, index: true },
    trackingUpdatedAt: { type: Date },
    shippedAt: { type: Date },
    deliveredAt: { type: Date },
    failedReason: { type: String, maxlength: 300 },
  },
  { timestamps: true, versionKey: false },
);

export const Shipment = mongoose.models.Shipment ?? mongoose.model('Shipment', shipmentSchema);
