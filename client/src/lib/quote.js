/**
 * The money on a quote, read from the server and never worked out here.
 *
 * The API answers with money objects ({ amount, currency }), so any arithmetic
 * done on one of them in the page is NaN, which the formatter prints as zero.
 * That is exactly how the checkout came to show a total of ٠ while the lines
 * above it added up: the discount was subtracted from the object. Every number
 * in the totals block comes through these functions, which only unwrap.
 */
export function minorOf(value) {
  const amount = value && typeof value === 'object' ? value.amount : value;
  return Number(amount) || 0;
}

/** What the buyer pays, as the server priced it (coupon already applied). */
export const quoteTotalMinor = (quote) => minorOf(quote?.grandTotal);

/** The coupon's own line, as the server priced it. */
export const quoteDiscountMinor = (quote) => minorOf(quote?.discount);

/** A total of zero is not a total: nothing can be confirmed against it. */
export const quoteIsPayable = (quote) =>
  quoteTotalMinor(quote) > 0 && (quote?.unavailable?.length ?? 1) === 0;
