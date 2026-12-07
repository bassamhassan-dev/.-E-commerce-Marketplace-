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

/**
 * Money as the API sends it: piasters and a currency, never a bare number.
 *
 * Prices in the shop are read one at a time, but the dashboard reads totals, so
 * it can ask for the short form: "٤٥٫٦ ألف" beside a big number is a fact the
 * eye can hold, where six digits are not.
 */
export function formatMoney(value, { compact = false } = {}) {
  const pounds = Number(value?.amount ?? 0) / 100;

  if (compact && pounds >= 1_000_000) return `${trimToTenth(pounds / 1_000_000)} مليون ج.م`;
  if (compact && pounds >= 10_000) return `${trimToTenth(pounds / 1_000)} ألف ج.م`;

  return pounds.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ج.م';
}

/** A count in the digits the copy uses, grouped so four figures stay readable. */
export function formatCount(value) {
  return toArabicDigits(Number(value || 0).toLocaleString('en-US'));
}

function trimToTenth(value) {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/** Arabic counts agree with their noun: one, two, a few, then the plural. */
export function arabicCount(value, { one, two, few, many }) {
  const count = Number(value || 0);

  if (count === 1) return one;
  if (count === 2) return two;
  if (count >= 3 && count <= 10) return `${toArabicDigits(count)} ${few}`;
  return `${toArabicDigits(count)} ${many}`;
}

/** "دلوقتي", "من ٥ دقايق", "من ساعتين": how long ago something happened. */
export function timeAgo(iso, now = Date.now()) {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';

  const minutes = Math.max(0, Math.floor((now - then) / 60_000));
  if (minutes < 1) return 'دلوقتي';
  if (minutes < 60)
    return `من ${arabicCount(minutes, { one: 'دقيقة', two: 'دقيقتين', few: 'دقايق', many: 'دقيقة' })}`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return `من ${arabicCount(hours, { one: 'ساعة', two: 'ساعتين', few: 'ساعات', many: 'ساعة' })}`;

  const days = Math.floor(hours / 24);
  if (days < 30)
    return `من ${arabicCount(days, { one: 'يوم', two: 'يومين', few: 'أيام', many: 'يوم' })}`;

  const months = Math.floor(days / 30);
  return `من ${arabicCount(months, { one: 'شهر', two: 'شهرين', few: 'شهور', many: 'شهر' })}`;
}

/** A day on a chart axis: "٧ ديسمبر". */
export function shortDay(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return toArabicDigits(
    date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  );
}


/**
 * The language the page is being read in.
 *
 * A name or a sentence can arrive as { ar, en }, and the helpers below are plain
 * functions called from render, so they cannot subscribe to the language store.
 * The store writes the choice here, and the root of the tree remounts when it
 * changes, so every read after that answers in the right language.
 */
let currentLanguage = 'ar';

export function setCurrentLanguage(lang) {
  currentLanguage = lang === 'en' ? 'en' : 'ar';
}

export function currentLang() {
  return currentLanguage;
}

/**
 * A name can arrive as one string or as { ar, en }: a screen shows one of them.
 *
 * English falls back to Arabic when the shop has no English for that row, which
 * is what the catalogue is full of today: a half-translated page reads worse
 * than an honest one, and a missing name is worse than both.
 */
export function nameOf(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (currentLanguage === 'en') return value.en || value.ar || '';

  return value.ar || value.en || '';
}

/** Digits in the reader's own numerals: ٠١٢ in Arabic, 012 in English. */
export function toDigits(value) {
  const text = String(value ?? '');
  if (currentLanguage === 'en') return text;

  return toArabicDigits(text);
}
