import mongoose from 'mongoose';

import { localizedName, localizedText } from '../../shared/models/localized.js';
import { guardSearchFields, searchSchema } from '../../shared/models/search.js';
import { buildSearchDoc } from '../../shared/text/search-text.js';
import { PRODUCT_STATUS, PRODUCT_STATUS_VALUES } from './product.states.js';

export const MAX_PRODUCT_IMAGES = 8;
export const MAX_VARIANTS = 30;

const imageSchema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    alt: { type: String, trim: true, maxlength: 160 },
  },
  { _id: false },
);

/**
 * A variant is what is actually sold and stocked: the red one in size M, with
 * its own SKU, price and count. Money is integer piasters, never a float.
 */
const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    attributes: { type: Map, of: String, default: () => ({}) },
    price: { type: Number, required: true, min: 1, max: 100_000_000 },
    compareAtPrice: { type: Number, min: 1, max: 100_000_000 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
);

const productSchema = new mongoose.Schema(
  {
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    name: { type: localizedName(), required: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: localizedText(), required: true },
    images: {
      type: [imageSchema],
      default: [],
      validate: {
        validator: (images) => images.length <= MAX_PRODUCT_IMAGES,
        message: `A product can have at most ${MAX_PRODUCT_IMAGES} images`,
      },
    },
    variants: {
      type: [variantSchema],
      default: [],
      validate: {
        validator: (variants) => variants.length <= MAX_VARIANTS,
        message: `A product can have at most ${MAX_VARIANTS} variants`,
      },
    },
    // Denormalized from the variants so the catalog can filter and sort by
    // price without unwinding an array on every query.
    // How many units of this product have actually reached a customer. It is
    // the whole of the best-sellers shelf, so it is written by the order
    // lifecycle and never by hand: see modules/product/sold-count.js.
    soldCount: { type: Number, default: 0, min: 0, index: true },
    priceFrom: { type: Number, min: 0, default: 0, index: true },
    priceTo: { type: Number, min: 0, default: 0 },
    status: {
      type: String,
      enum: PRODUCT_STATUS_VALUES,
      default: PRODUCT_STATUS.DRAFT,
      index: true,
    },
    publishedAt: { type: Date },
    hiddenReason: { type: String, maxlength: 500 },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hiddenAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

productSchema.add({ search: { type: searchSchema, default: () => ({}) } });

productSchema.index({ status: 1, category: 1, priceFrom: 1 });
// A typed prefix uses the text index; a near miss uses the trigram one.
productSchema.index({ 'search.text': 1 });
productSchema.index({ 'search.trigrams': 1 });

productSchema.pre('save', function refreshSearch() {
  this.search = buildSearchDoc([this.name, this.slug]);
});

guardSearchFields(productSchema);
// One SKU, one product: a unique multikey index stops two variants (in the same
// product or in two products of the same store) from sharing a SKU. The partial
// filter keeps products that have no variants yet out of the index, otherwise
// they would all collide on a missing SKU.
productSchema.index(
  { store: 1, 'variants.sku': 1 },
  { unique: true, partialFilterExpression: { 'variants.0': { $exists: true } } },
);

/** Recomputes the price range from the active variants. */
productSchema.methods.refreshPriceRange = function refreshPriceRange() {
  const prices = this.variants
    .filter((variant) => variant.isActive)
    .map((variant) => variant.price)
    .filter((price) => Number.isFinite(price));

  this.priceFrom = prices.length > 0 ? Math.min(...prices) : 0;
  this.priceTo = prices.length > 0 ? Math.max(...prices) : 0;

  return this;
};

export const Product = mongoose.models.Product ?? mongoose.model('Product', productSchema);
