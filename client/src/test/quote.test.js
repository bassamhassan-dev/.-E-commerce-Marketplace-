import { describe, expect, it } from 'vitest';

import { quoteDiscountMinor, quoteIsPayable, quoteTotalMinor } from '../lib/quote';

/* The checkout showed الإجمالي as ٠ while the lines above it added up, because
   the page subtracted the coupon from the money object the API returns. These
   are the numbers that page now renders. */
const priced = {
  subtotal: { amount: 780_000, currency: 'EGP' },
  shippingTotal: { amount: 3_000, currency: 'EGP' },
  taxMinor: { amount: 0, currency: 'EGP' },
  discount: { amount: 78_000, currency: 'EGP' },
  coupon: { code: 'SAVE10', discount: { amount: 78_000, currency: 'EGP' } },
  grandTotal: { amount: 705_000, currency: 'EGP' },
  unavailable: [],
};

describe('the quote totals', () => {
  it('reads the total the server priced, coupon already taken off', () => {
    expect(quoteTotalMinor(priced)).toBe(705_000);
    expect(quoteDiscountMinor(priced)).toBe(78_000);
    // Never NaN: NaN is what printed as ٠.
    expect(Number.isNaN(quoteTotalMinor(priced))).toBe(false);
  });

  it('reads a bare number as piastres as well', () => {
    expect(quoteTotalMinor({ grandTotal: 705_000 })).toBe(705_000);
    expect(quoteTotalMinor({ grandTotal: { amount: '705000' } })).toBe(705_000);
  });

  it('is not payable at zero, on a cart with a line it cannot sell, or with no quote', () => {
    expect(quoteIsPayable(priced)).toBe(true);
    expect(quoteIsPayable({ ...priced, grandTotal: { amount: 0, currency: 'EGP' } })).toBe(false);
    expect(quoteIsPayable({ ...priced, unavailable: [{ productId: 'gone' }] })).toBe(false);
    expect(quoteIsPayable(null)).toBe(false);
  });
});
