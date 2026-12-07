import mongoose from 'mongoose';

import { addressSchema } from './order.model.js';
import {
  PAYMENT_STATUS,
  PAYMENT_STATUS_VALUES,
  SELLER_ORDER_STATUS,
  SELLER_ORDER_STATUS_VALUES,
} from './order.states.js';

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { ar: { type: String, required: true }, en: { type: String } },
    sku: { type: String, required: true },
    attributes: { type: Map, of: String, default: () => ({}) },
    image: { type: String },
    unitPrice: { type: Number, required: true, min: 1 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

/**
 * One seller's part of a parent order. Everything here is a snapshot taken at
 * checkout: the name, the price, the SKU and the address are what the buyer
 * agreed to, and they must not change when the product is edited later.
 */
const sellerOrderSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    number: { type: String, required: true, unique: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 1 },
    shippingFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 1 },
    // The commission is charged on the goods, never on shipping (OPEN-02).
    // Base, rate and amount are all frozen at checkout: a rate changed later
    // never rewrites an order that was already placed.
    commissionBase: { type: Number, required: true, min: 1 },
    commissionRateBps: { type: Number, required: true, min: 0, max: 10000 },
    commissionAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: SELLER_ORDER_STATUS_VALUES,
      required: true,
      default: SELLER_ORDER_STATUS.PENDING,
      index: true,
    },
    statusChangedAt: { type: Date, default: () => new Date() },
    shippingAddress: { type: addressSchema, required: true },
    // Copied from the checkout so the seller ships with the number the courier
    // calls, without reading it off the address.
    contactPhone: { type: String, required: true, trim: true, maxlength: 20 },
    cancelledBy: { type: String, enum: ['customer', 'seller', 'admin'] },
    cancelReason: { type: String, maxlength: 300 },
    stockRestoredAt: { type: Date },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUS_VALUES,
      required: true,
      default: PAYMENT_STATUS.NOT_COLLECTED,
      index: true,
    },
    // The day the parcel arrived, which is what the 14-day return window counts
    // from (OPEN-14). It is a fact about the past, so it is stored, not derived.
    deliveredAt: { type: Date },
    collectedAmount: { type: Number, min: 0, default: 0 },
    collectedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

sellerOrderSchema.index({ store: 1, createdAt: -1 });

export const SellerOrder =
  mongoose.models.SellerOrder ?? mongoose.model('SellerOrder', sellerOrderSchema);
