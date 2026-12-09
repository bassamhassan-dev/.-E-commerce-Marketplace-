import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { sumMoney } from '../../shared/money/index.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Cart } from './cart.model.js';

/** The most one line can hold, the same ceiling the cart schema sets. */
const MAX_LINE = 99;

function attributesOf(variant) {
  const raw = variant.attributes ?? {};
  const entries = raw instanceof Map ? [...raw.entries()] : Object.entries(raw);

  return Object.fromEntries(entries.filter(([, value]) => value != null));
}

export function createCartService() {
  async function loadCart(user) {
    const customer = user?.id ?? user?._id;

    const existing = await Cart.findOne({ customer });
    if (existing) return existing;

    try {
      return await Cart.create({ customer, items: [] });
    } catch (error) {
      /* A shopper's first two adds can land together, and only one of them can
         create the row: the unique index lets one through and the other reads
         what it wrote. */
      if (error?.code === 11000) {
        const created = await Cart.findOne({ customer });
        if (created) return created;
      }

      throw error;
    }
  }

  /**
   * Turns the stored references into what a cart screen shows: current price,
   * current stock, and whether the line can still be bought at all.
   */
  async function resolve(cart) {
    const products = await Product.find({
      _id: { $in: cart.items.map((item) => item.product) },
    }).populate('store', 'name slug status');

    const byId = new Map(products.map((product) => [String(product._id), product]));

    const items = cart.items.map((item) => {
      const product = byId.get(String(item.product));
      const variant = product?.variants.id(item.variantId);
      const store = product?.store;
      const storeActive = store && store.status === STORE_STATUS.ACTIVE;
      const stockLeft = variant?.stock ?? 0;

      let problem = null;
      if (!product || !variant) problem = 'This product is no longer in the catalog';
      else if (!storeActive) problem = 'This store is not selling right now';
      else if (product.status !== PRODUCT_STATUS.PUBLISHED) {
        problem = 'This product is not published any more';
      } else if (!variant.isActive) problem = 'This option is no longer available';
      else if (stockLeft < item.quantity) problem = `Only ${stockLeft} left in stock`;

      return {
        id: String(item._id),
        productId: String(item.product),
        variantId: String(item.variantId),
        store: store ? { id: String(store._id), name: store.name, slug: store.slug } : null,
        name: product?.name ?? null,
        slug: product?.slug ?? null,
        image: product?.images?.[0]?.url ?? null,
        sku: variant?.sku ?? null,
        attributes: variant ? attributesOf(variant) : {},
        unitPrice: variant?.price ?? 0,
        quantity: item.quantity,
        lineTotal: (variant?.price ?? 0) * item.quantity,
        stockLeft,
        sellable: problem === null,
        problem,
      };
    });

    return {
      items,
      summary: {
        itemCount: items.reduce((total, item) => total + item.quantity, 0),
        lineCount: items.length,
        storeCount: new Set(items.map((item) => item.store?.id).filter(Boolean)).size,
        subtotal: sumMoney(items.map((item) => item.lineTotal)),
        hasProblems: items.some((item) => !item.sellable),
      },
    };
  }

  async function getCart({ user }) {
    return resolve(await loadCart(user));
  }

  /** Loads the product and variant and refuses anything that cannot be sold now. */
  async function sellableLine({ productId, variantId, quantity }, session = null) {
    const query = Product.findById(productId).populate('store', 'name slug status');
    if (session) query.session(session);
    const product = await query;

    if (!product) throw new AppError('NOT_FOUND', 'Product not found');

    const variant = product.variants.id(variantId);
    if (!variant) throw new AppError('NOT_FOUND', 'Variant not found');

    if (!product.store || product.store.status !== STORE_STATUS.ACTIVE) {
      throw new AppError('PRODUCT_UNAVAILABLE', 'This store is not selling right now');
    }

    if (product.status !== PRODUCT_STATUS.PUBLISHED) {
      throw new AppError('PRODUCT_UNAVAILABLE', 'This product is not published');
    }

    if (!variant.isActive) {
      throw new AppError('PRODUCT_UNAVAILABLE', 'This option is not available');
    }

    if (variant.stock < quantity) {
      throw new AppError('OUT_OF_STOCK', `Only ${variant.stock} left in stock`, {
        details: [{ field: 'quantity', message: `Only ${variant.stock} left in stock` }],
      });
    }

    return { product, variant };
  }

  /**
   * Adds a line, or bumps the line that is already there.
   *
   * Two taps on one button arrive together, and the read-then-write this used to
   * be let both of them see the same cart: the pair that both found no line
   * pushed two lines for one variant, and the pair that both found quantity one
   * wrote two over each other, so one of the taps vanished. The order prices
   * every line it finds, so a second line is a shopper charged twice for one
   * item. The read, the check and the write now run in one transaction: the
   * second request waits for the first or retries against what it wrote, and a
   * buyer ends up with one line holding the quantity they actually asked for.
   */
  async function addItem({ user, data }) {
    /* The row is created before the transaction: a first-ever add from two tabs
       at once would otherwise have both transactions inserting the same cart. */
    const cart = await loadCart(user);
    let written = null;

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const current = await Cart.findById(cart._id).session(session);

        const existing = current.items.find(
          (item) =>
            String(item.product) === String(data.productId) &&
            String(item.variantId) === String(data.variantId),
        );

        const quantity = (existing?.quantity ?? 0) + data.quantity;

        if (quantity > MAX_LINE) {
          throw new AppError('VALIDATION_ERROR', `A cart line holds at most ${MAX_LINE}`, {
            details: [{ field: 'quantity', message: `A cart line holds at most ${MAX_LINE}` }],
          });
        }

        const { product } = await sellableLine(
          { productId: data.productId, variantId: data.variantId, quantity },
          session,
        );

        if (existing) {
          existing.quantity = quantity;
        } else {
          current.items.push({
            product: product._id,
            variantId: data.variantId,
            store: product.store._id,
            quantity: data.quantity,
          });
        }

        await current.save({ session });
        written = current;
      });
    } finally {
      await session.endSession();
    }

    return resolve(written);
  }

  async function updateItem({ user, itemId, quantity }) {
    const cart = await loadCart(user);
    const item = cart.items.id(itemId);

    if (!item) throw new AppError('NOT_FOUND', 'Cart item not found');

    await sellableLine({ productId: item.product, variantId: item.variantId, quantity });
    item.quantity = quantity;
    await cart.save();

    return resolve(cart);
  }

  async function removeItem({ user, itemId }) {
    const cart = await loadCart(user);
    const item = cart.items.id(itemId);

    if (!item) throw new AppError('NOT_FOUND', 'Cart item not found');

    item.deleteOne();
    await cart.save();

    return resolve(cart);
  }

  async function clear({ user }) {
    const cart = await loadCart(user);
    cart.items = [];
    await cart.save();

    return resolve(cart);
  }

  return { getCart, addItem, updateItem, removeItem, clear, loadCart, resolve };
}
