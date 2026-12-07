/**
 * Money is an integer number of piasters and nothing else. 129900 means
 * 1,299.00 EGP. There is no float anywhere in this codebase, and every amount
 * that leaves the API carries its currency.
 */
export const CURRENCY = 'EGP';

export function money(piasters) {
  return { amount: Number.isFinite(piasters) ? piasters : 0, currency: CURRENCY };
}

export function sumMoney(values) {
  return values.reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);
}

/** "1,299.00 EGP", for logs and email only. The API never sends a formatted amount. */
export function formatMoney(piasters) {
  return `${(piasters / 100).toFixed(2)} ${CURRENCY}`;
}
