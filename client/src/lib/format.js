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

/**
 * A number with the noun that agrees with it.
 *
 * Arabic does not take a plain plural after every number: one takes «ثانية
 * واحدة», two takes the dual «ثانيتين», three to ten take the plural «٣ ثواني»,
 * and eleven and up go back to the singular «١١ ثانية». Every count in the
 * interface comes through here so the grammar is decided once.
 */
export function arabicCount(value, { one, two, few, many }) {
  const count = Math.max(0, Math.trunc(Number(value) || 0));
  const digits = toArabicDigits(count);
  if (count === 1) return one;
  if (count === 2) return two;
  if (count >= 3 && count <= 10) return `${digits} ${few}`;
  return `${digits} ${many}`;
}
