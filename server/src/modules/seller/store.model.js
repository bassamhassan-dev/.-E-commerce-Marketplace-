import mongoose from 'mongoose';

import { STORE_STATUS, STORE_STATUS_VALUES } from './seller.states.js';

/**
 * Created once, when the application is approved. Products and orders will
 * hang off this document, which is why it is separate from the application.
 */
const storeSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    profile: { type: mongoose.Schema.Types.ObjectId, ref: 'SellerProfile', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000 },
    phone: { type: String, trim: true },
    status: {
      type: String,
      enum: STORE_STATUS_VALUES,
      required: true,
      default: STORE_STATUS.ACTIVE,
      index: true,
    },
    statusReason: { type: String, maxlength: 500 },
    // Shipping is priced per governorate, in piasters. A governorate with no
    // rate cannot be checked out to from this store.
    shippingRates: {
      type: Map,
      of: { type: Number, min: 0, max: 100_000 },
      default: () => new Map(),
    },
    statusChangedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true, versionKey: false },
);

export const Store = mongoose.models.Store ?? mongoose.model('Store', storeSchema);
