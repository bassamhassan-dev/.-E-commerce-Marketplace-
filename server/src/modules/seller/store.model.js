import mongoose from 'mongoose';

import { guardSearchFields, searchSchema } from '../../shared/models/search.js';
import { buildSearchDoc } from '../../shared/text/search-text.js';
import { STORE_STATUS, STORE_STATUS_VALUES } from './seller.states.js';

const shippingCompanySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // A template like "https://www.aramex.com/track/{tracking}". The tracking
    // number is substituted when the seller ships, so the buyer gets a link.
    trackingUrlPattern: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

export const MAX_SHIPPING_COMPANIES = 10;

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
    // The couriers this store actually works with. The seller picks one per
    // order when shipping it (OPEN-07), and the list is what they pick from.
    shippingCompanies: { type: [shippingCompanySchema], default: [] },
    statusChangedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true, versionKey: false },
);

storeSchema.add({ search: { type: searchSchema, default: () => ({}) } });

storeSchema.index({ 'search.text': 1 });
storeSchema.index({ 'search.trigrams': 1 });

storeSchema.pre('save', function refreshSearch() {
  this.search = buildSearchDoc([this.name, this.slug]);
});

guardSearchFields(storeSchema);

export const Store = mongoose.models.Store ?? mongoose.model('Store', storeSchema);
