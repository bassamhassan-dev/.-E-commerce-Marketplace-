import mongoose from 'mongoose';

import { localizedName } from '../../shared/models/localized.js';

export const DEAL_SOURCE = Object.freeze({ QUERY: 'query', CURATED: 'curated' });
export const DEAL_SOURCE_VALUES = Object.freeze(Object.values(DEAL_SOURCE));

export const DEAL_SORT_VALUES = Object.freeze([
  'newest',
  'price_asc',
  'price_desc',
  'best_selling',
]);

/**
 * What a shelf is made of. A shelf of products is the catalogue's own rows; a
 * shelf of categories is the tiles that lead into it; a shelf of stores is the
 * shops behind it. They share one row, one order and one on/off switch, because
 * they are the same thing to the admin: a shelf on the homepage.
 */
export const DEAL_KIND = Object.freeze({
  PRODUCTS: 'products',
  CATEGORIES: 'categories',
  STORES: 'stores',
});
export const DEAL_KIND_VALUES = Object.freeze(Object.values(DEAL_KIND));

/** A block is a shelf: a small label, a set of products, and a card beside them. */
export const MIN_PRODUCTS_PER_BLOCK = 2;
export const MAX_PRODUCTS_PER_BLOCK = 12;

const dealQuerySchema = new mongoose.Schema(
  {
    categorySlug: { type: String, trim: true, maxlength: 60 },
    storeSlug: { type: String, trim: true, maxlength: 60 },
    // The discount is read from a variant's own compareAtPrice, never invented.
    minDiscountPercent: { type: Number, min: 0, max: 90, default: 0 },
    sort: { type: String, enum: DEAL_SORT_VALUES, default: 'newest' },
    limit: { type: Number, min: 1, max: MAX_PRODUCTS_PER_BLOCK, default: 6 },
  },
  { _id: false },
);

/**
 * A deal block is the admin's too. Either it names products (curated, in their
 * order) or it names a rule (query), and the server resolves that rule when the
 * storefront asks, so a block follows the catalogue instead of a frozen copy of
 * it. A block that resolves to nothing useful is dropped rather than rendered
 * half empty.
 */
const dealBlockSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'A block key uses lowercase letters, numbers and dashes'],
    },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    // The small label above the shelf, e.g. "عروض المنزل والمطبخ".
    title: { type: localizedName({ maxlength: 60 }), required: true },
    kind: { type: String, enum: DEAL_KIND_VALUES, default: DEAL_KIND.PRODUCTS },
    source: { type: String, enum: DEAL_SOURCE_VALUES, required: true },
    query: { type: dealQuerySchema, default: () => ({}) },
    productIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
      default: [],
      validate: {
        validator: (ids) => ids.length <= MAX_PRODUCTS_PER_BLOCK,
        message: `A block holds at most ${MAX_PRODUCTS_PER_BLOCK} products`,
      },
    },
    // A shelf of categories names its tiles, in the admin's order. A category
    // with no photo of its own borrows the newest photo published in it.
    categorySlugs: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
      validate: {
        validator: (slugs) => slugs.length <= MAX_PRODUCTS_PER_BLOCK,
        message: `A shelf holds at most ${MAX_PRODUCTS_PER_BLOCK} categories`,
      },
    },
    // A shelf of stores names the shops it shows, in the admin's order.
    storeSlugs: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      default: [],
      validate: {
        validator: (slugs) => slugs.length <= MAX_PRODUCTS_PER_BLOCK,
        message: `A shelf holds at most ${MAX_PRODUCTS_PER_BLOCK} stores`,
      },
    },
    categoryImages: {
      type: [{ slug: { type: String, trim: true }, url: { type: String, trim: true } }],
      default: [],
    },
    promo: { type: mongoose.Schema.Types.ObjectId, ref: 'Promo', default: null },
  },
  { timestamps: true, versionKey: false },
);

dealBlockSchema.index({ isActive: 1, order: 1 });

dealBlockSchema.path('productIds').validate({
  validator(ids) {
    if (this.kind !== DEAL_KIND.PRODUCTS) return true;
    if (this.source !== DEAL_SOURCE.CURATED) return true;

    return Array.isArray(ids) && ids.length > 0;
  },
  message: 'A curated block needs at least one product',
});

dealBlockSchema.path('endsAt').validate({
  validator(value) {
    if (!value || !this.startsAt) return true;

    return value > this.startsAt;
  },
  message: 'A block cannot end before it starts',
});

export const DealBlock = mongoose.models.DealBlock ?? mongoose.model('DealBlock', dealBlockSchema);
