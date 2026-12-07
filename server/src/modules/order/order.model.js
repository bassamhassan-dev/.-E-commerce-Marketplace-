import mongoose from 'mongoose';

import { PAYMENT_STATUS, PAYMENT_STATUS_VALUES } from './order.states.js';

const addressSchema = new mongoose.Schema(
  {
    recipientName: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    governorate: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    street: { type: String, required: true, trim: true, maxlength: 200 },
    building: { type: String, trim: true, maxlength: 40 },
    floor: { type: String, trim: true, maxlength: 20 },
    apartment: { type: String, trim: true, maxlength: 20 },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

/**
 * The parent order: one checkout, one customer, one address, one total. It has
 * no status field on purpose - its status is computed from its seller orders.
 */
const orderSchema = new mongoose.Schema(
  {
    number: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    address: { type: addressSchema, required: true },
    // The number the courier actually calls, separate from the address phone and
    // required at checkout: a parcel with nobody to call is a failed delivery.
    contactPhone: { type: String, required: true, trim: true, maxlength: 20 },
    // Snapshot of the signed-in account's email, never a value the client sent.
    customerEmail: { type: String, required: true, trim: true, lowercase: true },
    note: { type: String, trim: true, maxlength: 500 },
    // Recomputed from the parts: a fully cancelled order has nothing left in it.
    itemsCount: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    shippingTotal: { type: Number, required: true, min: 0 },
    // Zero in Phase 1, recorded on every order from the first one (OPEN-13).
    taxMinor: { type: Number, required: true, min: 0, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'EGP' },
    // The code is kept as it was used and the amount it took off is frozen here:
    // editing the coupon later never rewrites what this buyer was charged.
    couponCode: { type: String, default: null, uppercase: true, trim: true },
    couponDiscount: { type: Number, default: 0, min: 0 },
    paymentMethod: { type: String, required: true, enum: ['cod'], default: 'cod' },
    // Recomputed from the parts on read; stored so the order can be listed
    // without loading every seller order.
    paymentStatus: {
      type: String,
      enum: [...PAYMENT_STATUS_VALUES, 'partially_collected'],
      default: PAYMENT_STATUS.NOT_COLLECTED,
    },
    // A retried checkout carries the same key: the unique index below is what
    // makes a second order impossible, not a check in the code.
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ customer: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ customer: 1, createdAt: -1 });

export const Order = mongoose.models.Order ?? mongoose.model('Order', orderSchema);
export { addressSchema };
