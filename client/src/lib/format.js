/** Prices in this app are whole Egyptian pounds, shown the way the design does. */
export function money(value) {
  return Number(value || 0).toLocaleString('en-US') + ' ج.م';
}

/** The strikethrough price is only shown when there is a real discount. */
export function discountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return null;
  return Math.round((1 - price / oldPrice) * 100);
}

/** Prices come from the API in piastres; the UI works in whole pounds. */
export function piastresToPounds(value) {
  return Math.round(Number(value || 0) / 100);
}

/**
 * An API amount, `{ amount, currency }` in piastres, written the way the shop
 * writes money. Whole pounds stay whole; a price that carries piastres keeps
 * them rather than rounding a total the buyer was charged.
 */
export function moneyFromMinor(value) {
  const piastres = Number(value && typeof value === 'object' ? value.amount : value) || 0;
  const pounds = piastres / 100;
  const fraction = Number.isInteger(pounds) ? 0 : 2;

  return (
    pounds.toLocaleString('en-US', {
      minimumFractionDigits: fraction,
      maximumFractionDigits: 2,
    }) + ' ج.م'
  );
}

/** Latin digits -> the Arabic-Indic digits the copy uses. */
export function toArabicDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}
