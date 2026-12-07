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

/** A shelf: its label, the card beside it when the card is live, and its products. */
export function serializeDealSection({ block, products, promo }) {
  return {
    id: String(block._id),
    key: block.key,
    title: localized(block.title),
    promo: serializePromo(promo),
    products: products.map(serializeDealProduct).filter(Boolean),
  };
}
