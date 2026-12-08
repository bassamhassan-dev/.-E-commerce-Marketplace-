import { money } from '../../shared/money/index.js';

function localized(value) {
  if (!value) return null;

  return { ar: value.ar, en: value.en ?? null };
}

/** A promo card as the storefront paints it. Nothing about its window leaks out. */
export function serializePromo(promo) {
  if (!promo) return null;

  return {
    id: String(promo._id ?? promo.id),
    key: promo.key,
    tone: promo.tone,
    image: { url: promo.image?.url ?? null, alt: promo.image?.alt ?? null },
    kicker: localized(promo.kicker),
    title: localized(promo.title),
    sub: localized(promo.sub),
    offer: promo.offer
      ? { label: localized(promo.offer.label), value: localized(promo.offer.value) }
      : null,
    target: promo.target
      ? {
          kind: promo.target.kind,
          slug: promo.target.slug ?? null,
          q: promo.target.q ?? null,
          href: promo.target.href ?? null,
        }
      : null,
  };
}

/** The admin sees the switch and the window, which the storefront never does. */
export function serializePromoAdmin(promo) {
  return {
    ...serializePromo(promo),
    placement: promo.placement,
    order: promo.order,
    isActive: promo.isActive,
    startsAt: promo.startsAt ?? null,
    endsAt: promo.endsAt ?? null,
    createdAt: promo.createdAt ?? null,
    updatedAt: promo.updatedAt ?? null,
  };
}

/** A shelf as the admin edits it: the rule or the list, and when it runs. */
export function serializeDealBlockAdmin(block) {
  return {
    id: String(block._id),
    key: block.key,
    order: block.order,
    isActive: block.isActive,
    startsAt: block.startsAt ?? null,
    endsAt: block.endsAt ?? null,
    title: localized(block.title),
    kind: block.kind ?? 'products',
    source: block.source,
    categorySlugs: block.categorySlugs ?? [],
    storeSlugs: block.storeSlugs ?? [],
    categoryImages: (block.categoryImages ?? []).map((row) => ({
      slug: row.slug,
      url: row.url,
    })),
    query: block.query
      ? {
          categorySlug: block.query.categorySlug ?? null,
          storeSlug: block.query.storeSlug ?? null,
          minDiscountPercent: block.query.minDiscountPercent ?? 0,
          sort: block.query.sort ?? null,
          limit: block.query.limit ?? null,
        }
      : null,
    productIds: (block.productIds ?? []).map((id) => String(id)),
    promoId: block.promo ? String(block.promo) : null,
    createdAt: block.createdAt ?? null,
    updatedAt: block.updatedAt ?? null,
  };
}

/**
 * One product on a shelf. The crossed-out price is the variant's own
 * compareAtPrice, paired with the cheapest active variant's price, so the two
 * numbers always describe the same thing.
 */
export function serializeDealProduct(product) {
  if (!product) return null;

  const active = (product.variants ?? []).filter(
    (variant) => variant.isActive !== false && Number.isFinite(variant.price) && variant.price > 0,
  );
  const cheapest = active.slice().sort((a, b) => a.price - b.price)[0] ?? null;
  const price = cheapest ? cheapest.price : product.priceFrom;
  const compareAt =
    cheapest && Number.isFinite(cheapest.compareAtPrice) && cheapest.compareAtPrice > price
      ? cheapest.compareAtPrice
      : null;

  return {
    id: String(product._id),
    slug: product.slug,
    /* The card buys the variant it is priced with. Without this id the add call
       has nothing to point at, and the API answers a missing variant with a
       validation error rather than a line in the cart. */
    variantId: cheapest ? String(cheapest._id) : null,
    name: localized(product.name),
    image: product.images?.[0]
      ? { url: product.images[0].url, alt: product.images[0].alt ?? null }
      : null,
    price: money(price),
    compareAtPrice: compareAt === null ? null : money(compareAt),
    discountPercent:
      compareAt === null ? null : Math.round(((compareAt - price) / compareAt) * 100),
    store:
      product.store && product.store.name
        ? { name: product.store.name, slug: product.store.slug ?? null }
        : null,
    inStock: active.some((variant) => variant.stock > 0),
  };
}

/**
 * الشباك as the storefront paints it: one line, and the photos that pass behind
 * the arch. A product that lost its photo on the way through is dropped rather
 * than drawn as a hole in the line.
 */
export function serializeBrandWindow(row) {
  return {
    isActive: Boolean(row?.isActive),
    line: row?.line ? localized(row.line) : null,
    products: (row?.products ?? []).map(serializeDealProduct).filter((product) => product?.image),
  };
}

/** The admin sees the same row, plus when he last changed it. */
export function serializeBrandWindowAdmin(row) {
  return {
    isActive: row.isActive,
    line: row.line ? localized(row.line) : null,
    updatedAt: row.updatedAt ?? null,
  };
}

/** One category tile: what it opens, what it is called and the photo on it. */
export function serializeCategoryTile(tile) {
  return {
    slug: tile.slug,
    name: localized(tile.name),
    image: tile.image ? { url: tile.image.url, alt: tile.image.alt ?? null } : null,
    productCount: tile.productCount,
  };
}

/** One store card: the shop, its price spread and how much it holds. */
export function serializeStoreCard(card) {
  return {
    slug: card.slug,
    name: card.name,
    productCount: card.productCount,
    priceFrom: card.priceFrom === null ? null : money(card.priceFrom),
    priceTo: card.priceTo === null ? null : money(card.priceTo),
    image: card.image ? { url: card.image.url, alt: card.image.alt ?? null } : null,
  };
}

/**
 * A shelf: its label, what it is made of, the card beside it when the card is
 * live, and its items. `kind` says which of `products` or `categories` the
 * client should paint; the other is empty.
 */
export function serializeDealSection({
  block,
  products = [],
  categories = [],
  stores = [],
  promo,
}) {
  return {
    id: String(block._id),
    key: block.key,
    kind: block.kind ?? 'products',
    title: localized(block.title),
    promo: serializePromo(promo),
    products: products.map(serializeDealProduct).filter(Boolean),
    categories: categories.map(serializeCategoryTile).filter(Boolean),
    stores: stores.map(serializeStoreCard).filter(Boolean),
  };
}
