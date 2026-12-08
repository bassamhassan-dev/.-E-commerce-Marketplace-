import { describe, expect, it } from 'vitest';

import { serializeDealProduct } from '../../src/modules/merch/merch.serializer.js';

/** A product the way the shelf query hands it over: variants with ids and prices. */
function product(variants) {
  return {
    _id: 'p1',
    slug: 'lamp',
    name: { ar: 'لمبة' },
    images: [{ url: '/img/lamp.jpg' }],
    priceFrom: 50_000,
    variants,
  };
}

describe('serializeDealProduct', () => {
  /* The card is a button that buys one variant. The price it shows and the id
     it sends have to be the same variant, or the card prices one thing and
     adds another. */
  it('names the variant the card is priced with', () => {
    const card = serializeDealProduct(
      product([
        { _id: 'v1', price: 90_000, isActive: true, stock: 3 },
        { _id: 'v2', price: 70_000, isActive: true, stock: 1 },
        { _id: 'v3', price: 10_000, isActive: false, stock: 5 },
      ]),
    );

    expect(card.variantId).toBe('v2');
    expect(card.price).toEqual({ amount: 70_000, currency: 'EGP' });
  });

  it('has nothing to buy when no variant is on sale', () => {
    const card = serializeDealProduct(
      product([{ _id: 'v1', price: 0, isActive: true, stock: 0 }]),
    );

    expect(card.variantId).toBeNull();
  });
});
