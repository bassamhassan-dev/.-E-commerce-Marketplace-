import mongoose from 'mongoose';

/** How many things one person may keep. A list that never ends is not a list. */
export const MAX_WISHLIST = 100;

/**
 * What someone wants but has not bought.
 *
 * One row per account, holding product ids in the order they were added. The
 * price is never stored here: a wishlist that remembers yesterday's price shows
 * a number the shop will not honour, so the list is read through the catalogue.
 */
const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    products: {
      type: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true } }],
      default: [],
    },
  },
  { timestamps: true, versionKey: false },
);

export const Wishlist = mongoose.models.Wishlist ?? mongoose.model('Wishlist', wishlistSchema);
