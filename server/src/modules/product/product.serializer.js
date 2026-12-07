import { money } from '../../shared/money/index.js';

function attributesOf(variant) {
  const raw = variant.attributes ?? {};
  const entries = raw instanceof Map ? [...raw.entries()] : Object.entries(raw);

  return Object.fromEntries(entries.filter(([, value]) => value != null));
}

function serializeVariant(variant, { withStock }) {
  return {
    id: String(variant._id),
    sku: variant.sku,
    attributes: attributesOf(variant),
    price: variant.price,
    compareAtPrice: variant.compareAtPrice ?? null,
    isActive: variant.isActive,
    ...(withStock
      ? { stock: variant.stock }
      : { inStock: Boolean(variant.isActive && variant.stock > 0) }),
  };
}

/**
 * One product, three audiences:
 *  - public : what a visitor may see. No stock counts, no admin notes.
 *  - seller : their own listing, with stock counts and the reason if it was hidden.
 *  - admin  : the same, plus who hid it and when.
 */
export function serializeProduct(product, { audience = 'public' } = {}) {
  if (!product) return null;

  const withStock = audience !== 'public';
  const store =
    product.store && typeof product.store === 'object' && product.store.name
      ? { id: String(product.store._id), name: product.store.name, slug: product.store.slug }
      : { id: product.store ? String(product.store) : null };

  return {
    id: String(product._id),
    name: { ar: product.name.ar, en: product.name.en ?? null },
    slug: product.slug,
    description: { ar: product.description.ar, en: product.description.en ?? null },
    status: product.status,
    store,
    categoryId: String(product.category?._id ?? product.category),
    price: { from: product.priceFrom, to: product.priceTo, currency: 'EGP' },
    images: product.images.map((image) => ({
      publicId: image.publicId,
      url: image.url,
      width: image.width ?? null,
      height: image.height ?? null,
      alt: image.alt ?? null,
    })),
    variants: product.variants.map((variant) => serializeVariant(variant, { withStock })),
    inStock: product.variants.some((variant) => variant.isActive && variant.stock > 0),
    publishedAt: product.publishedAt ?? null,
    hiddenReason: audience === 'public' ? undefined : (product.hiddenReason ?? null),
    hiddenAt: audience === 'admin' ? (product.hiddenAt ?? null) : undefined,
    hiddenBy: audience === 'admin' && product.hiddenBy ? String(product.hiddenBy) : undefined,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

/** One line of the restock list: enough to find the variant and change its stock. */
export function serializeStockRow(row) {
  return {
    productId: row.productId,
    name: { ar: row.name?.ar ?? null, en: row.name?.en ?? null },
    slug: row.slug,
    variantId: row.variantId,
    sku: row.sku,
    stock: row.stock,
    price: money(row.price),
  };
}

export function serializeMovement(movement) {
  return {
    id: String(movement._id),
    variantId: String(movement.variantId),
    sku: movement.sku,
    delta: movement.delta,
    stockAfter: movement.stockAfter,
    reason: movement.reason,
    note: movement.note ?? null,
    actorRole: movement.actorRole ?? null,
    createdAt: movement.createdAt,
  };
}
