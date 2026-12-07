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

/** Latin digits -> the Arabic-Indic digits the copy uses. */
export function toArabicDigits(value) {
  return String(value).replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}
