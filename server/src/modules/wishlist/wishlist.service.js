import { AppError } from '../../shared/errors/app-error.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { serializeProduct } from '../product/product.serializer.js';
import { MAX_WISHLIST, Wishlist } from './wishlist.model.js';

function idOf(user) {
  return user?._id ?? user?.id ?? user;
}

/**
 * The wishlist, read through the catalogue.
 *
 * The row keeps ids and nothing else, so a product that is unpublished, hidden
 * or deleted simply stops appearing - the list cannot promise something the shop
 * no longer sells.
 */
export function createWishlistService() {
  async function read({ user }) {
    const row = await Wishlist.findOne({ user: idOf(user) }).lean();
    const ids = (row?.products ?? []).map((entry) => entry.product);
    if (ids.length === 0) return { products: [], count: 0 };

    const found = await Product.find({
      _id: { $in: ids },
      status: PRODUCT_STATUS.PUBLISHED,
    }).populate('store', 'name slug');

    const byId = new Map(found.map((product) => [String(product._id), product]));
    const products = ids.map((id) => byId.get(String(id))).filter(Boolean).map((product) => serializeProduct(product));

    return { products, count: products.length };
  }

  async function add({ user, productId }) {
    const product = await Product.findOne({ _id: productId, status: PRODUCT_STATUS.PUBLISHED });
    if (!product) throw new AppError('NOT_FOUND', 'Product not found');

    const row = await Wishlist.findOneAndUpdate(
      { user: idOf(user) },
      { $setOnInsert: { user: idOf(user) } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    if (row.products.some((entry) => String(entry.product) === String(productId))) {
      return read({ user });
    }

    if (row.products.length >= MAX_WISHLIST) {
      throw new AppError('VALIDATION_ERROR', 'The wishlist is full', {
        details: [{ field: 'productId', message: `A wishlist holds ${MAX_WISHLIST} products` }],
      });
    }

    row.products.push({ product: product._id });
    await row.save();

    return read({ user });
  }

  async function remove({ user, productId }) {
    await Wishlist.updateOne({ user: idOf(user) }, { $pull: { products: { product: productId } } });

    return read({ user });
  }

  return { read, add, remove };
}
