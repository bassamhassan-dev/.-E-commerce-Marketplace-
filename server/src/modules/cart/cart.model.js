import mongoose from 'mongoose';

/**
 * One cart per account. It stores references and quantities only - never a
 * price. The price a buyer pays is read from the database at checkout, so a
 * cart that sat open for a week cannot lock in an old price or an old stock
 * count.
 */
const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'Store', required: true },
    quantity: { type: Number, required: true, min: 1, max: 99 },
    addedAt: { type: Date, default: () => new Date() },
  },
  { _id: true },
);

const cartSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const Cart = mongoose.models.Cart ?? mongoose.model('Cart', cartSchema);
