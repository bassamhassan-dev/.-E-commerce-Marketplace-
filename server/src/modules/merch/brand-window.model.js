import mongoose from 'mongoose';

/** One row, so the key is what makes it a singleton. */
export const BRAND_WINDOW_KEY = 'storefront-window';

/**
 * The line the window says until the admin writes his own.
 *
 * It is one line, and it is a fact about the store: everything sold on this site
 * comes from shops in Egypt. Nothing here promises a delivery time or a payment
 * term, because no shop has committed to one.
 */
export const BRAND_WINDOW_DEFAULT_LINE = Object.freeze({
  ar: 'محلات مصر كلها في شباك واحد',
  en: 'Every shop in Egypt, in one window',
});

export const BRAND_WINDOW_LINE_MAX = 90;

const lineSchema = new mongoose.Schema(
  {
    ar: { type: String, required: true, trim: true, maxlength: BRAND_WINDOW_LINE_MAX },
    en: { type: String, trim: true, maxlength: BRAND_WINDOW_LINE_MAX, default: null },
  },
  { _id: false },
);

/**
 * الشباك: the one block on the storefront that is not a shelf.
 *
 * A brand block has no order and no rule, because its position is fixed between
 * the sections: it is the store introducing itself, not a row of goods. What the
 * admin owns is whether it shows and what it says, since what appears on the
 * site is his to change. The product photos behind the arch are not stored here
 * at all: they are read from the live catalogue every time, so the window can
 * never show a product that no longer exists.
 */
const brandWindowSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: BRAND_WINDOW_KEY },
    isActive: { type: Boolean, default: true },
    line: {
      type: lineSchema,
      default: () => ({ ...BRAND_WINDOW_DEFAULT_LINE }),
    },
  },
  { timestamps: true },
);

// Registered once: the validation schema imports this file too, and a second
// registration in the same process throws.
export const BrandWindow =
  mongoose.models.BrandWindow || mongoose.model('BrandWindow', brandWindowSchema);
