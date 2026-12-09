import { describe, expect, it } from 'vitest';

import { copyFor } from '../../../lib/copy';
import { toDigits } from '../../../lib/format';
import { sellerAttention } from './sellerAttention';

const ar = (key, vars) => copyFor('ar', key, vars);
const DASH = (over = {}) => ({
  overview: {
    money: { disputed: { total: { amount: 0 } } },
    orders: { needsAction: { toConfirm: 0, toShip: 0 } },
    returns: { awaitingDecision: 0 },
    products: 0,
    ...(over.overview || {}),
  },
  catalog: { outOfStock: 0, ...(over.catalog || {}) },
});

describe('what is waiting on the shop', () => {
  it('says nothing when nothing is waiting', () => {
    expect(sellerAttention(DASH(), ar)).toEqual([]);
  });

  it('puts the customer who is waiting first, then the parcels', () => {
    const items = sellerAttention(
      DASH({ overview: { orders: { needsAction: { toConfirm: 2, toShip: 3 } } } }),
      ar,
    );

    expect(items.map((item) => item.key)).toEqual(['confirm', 'ship']);
    expect(items[0].title).toBe(ar('bo.count.toConfirm', { count: 2 }));
    expect(items[0].count).toBe(toDigits('2'));
    expect(items[0].href).toBe('/seller/orders');
    expect(items[1].href).toBe('/seller/orders');
  });

  it('sends a return decision to the returns desk', () => {
    const items = sellerAttention(DASH({ overview: { returns: { awaitingDecision: 1 } } }), ar);

    expect(items[0]).toMatchObject({ key: 'returns', href: '/seller/returns', tone: 'danger' });
  });

  it('counts the money in dispute, and links it to the orders', () => {
    const items = sellerAttention(
      DASH({ overview: { money: { disputed: { total: { amount: 125050, currency: 'EGP' } } } } }),
      ar,
    );

    expect(items[0].key).toBe('disputed');
    expect(items[0].title).toBe(ar('bo.att.disputed'));
    expect(items[0].count).toContain(toDigits('1'));
    expect(items[0].href).toBe('/seller/orders');
  });

  it('sends a shop with nothing left to sell to its products', () => {
    const items = sellerAttention(DASH({ catalog: { outOfStock: 4 } }), ar);

    expect(items[0]).toMatchObject({ key: 'stock', href: '/seller/products', tone: 'gold' });
    expect(items[0].title).toBe(ar('bo.count.publishedOut', { count: 4 }));
  });

  it('stacks every one of them in the order it costs the shop money', () => {
    const items = sellerAttention(
      DASH({
        overview: {
          orders: { needsAction: { toConfirm: 1, toShip: 1 } },
          returns: { awaitingDecision: 1 },
          money: { disputed: { total: { amount: 100 } } },
        },
        catalog: { outOfStock: 1 },
      }),
      ar,
    );

    expect(items.map((item) => item.key)).toEqual(['confirm', 'ship', 'returns', 'disputed', 'stock']);
  });
});
