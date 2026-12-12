/**
 * The two currencies, one per language.
 *
 * Arabic keeps the shop's own mark and the digits it has always used. English
 * uses the code and Latin numerals, because a page in English that prints
 * Arabic-Indic digits reads as Arabic wearing a coat.
 */
const CURRENCY_AR = ' ج.م';
const CURRENCY_EN = ' EGP';

/** Prices in this app are whole Egyptian pounds, shown the way the design does. */
export function money(value) {
  return toDigits(Number(value || 0).toLocaleString('en-US')) + currencyMark();
}

function currencyMark() {
  return currentLanguage === 'en' ? CURRENCY_EN : CURRENCY_AR;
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
    toDigits(
      pounds.toLocaleString('en-US', {
        minimumFractionDigits: fraction,
        maximumFractionDigits: 2,
      }),
    ) + currencyMark()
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

  if (compact && pounds >= 1_000_000) {
    const size = trimToTenth(pounds / 1_000_000);
    return currentLanguage === 'en' ? `${size}M EGP` : `${toDigits(size)} مليون ج.م`;
  }

  if (compact && pounds >= 10_000) {
    const size = trimToTenth(pounds / 1_000);
    return currentLanguage === 'en' ? `${size}k EGP` : `${toDigits(size)} ألف ج.م`;
  }

  return toDigits(pounds.toLocaleString('en-US', { maximumFractionDigits: 0 })) + currencyMark();
}

/**
 * A count, read the way a person typed it.
 *
 * The same number has two keyboards: "66" and "٦٦" are one count, and a buyer
 * typing an address on an Arabic keyboard stores the second. Number() reads
 * only the first and answers NaN for the other, which is how a stored building
 * number became "عمارة NaN" on the seller's order screen. Digits are folded to
 * Latin before the parse, and anything that is still not a number is returned
 * as it was written: a floor called "أرضي" is not a count, and "NaN" is never
 * an answer to anything.
 */
export function formatCount(value) {
  const count = asCount(value);
  if (count === null) return String(value ?? '');

  const grouped = count.toLocaleString('en-US');
  return currentLanguage === 'en' ? grouped : toArabicDigits(grouped);
}

const ARABIC_INDIC = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;

function asCount(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const latin = String(value)
    .trim()
    .replace(ARABIC_INDIC, (digit) => String(digit.codePointAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC, (digit) => String(digit.codePointAt(0) - 0x06f0));

  const parsed = Number(latin);

  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * A counted noun, agreeing with its number in the language being read.
 *
 * Arabic keeps the four forms it has always used; English needs only the two it
 * actually has. Both are given at the call site so the pair stays readable.
 */
export function countText(value, { ar, en }) {
  const count = Number(value || 0);
  if (currentLanguage !== 'en') return arabicCount(count, ar);

  return `${count.toLocaleString('en-US')} ${count === 1 ? en.one : en.many}`;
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
  if (minutes < 1) return currentLanguage === 'en' ? 'just now' : 'دلوقتي';
  if (minutes < 60) {
    return currentLanguage === 'en'
      ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
      : `من ${arabicCount(minutes, { one: 'دقيقة', two: 'دقيقتين', few: 'دقايق', many: 'دقيقة' })}`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return currentLanguage === 'en'
      ? `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
      : `من ${arabicCount(hours, { one: 'ساعة', two: 'ساعتين', few: 'ساعات', many: 'ساعة' })}`;
  }

  const days = Math.floor(hours / 24);
  if (days < 30) {
    return currentLanguage === 'en'
      ? `${days} ${days === 1 ? 'day' : 'days'} ago`
      : `من ${arabicCount(days, { one: 'يوم', two: 'يومين', few: 'أيام', many: 'يوم' })}`;
  }

  const months = Math.floor(days / 30);
  if (currentLanguage === 'en') return `${months} ${months === 1 ? 'month' : 'months'} ago`;

  return `من ${arabicCount(months, { one: 'شهر', two: 'شهرين', few: 'شهور', many: 'شهر' })}`;
}

/** A day on a chart axis: "٧ ديسمبر", or "7 December" in English. */
export function shortDay(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  if (currentLanguage === 'en') {
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  }

  return toArabicDigits(
    date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
  );
}

/** A full date, the way the language writes one. */
export function fullDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  if (currentLanguage === 'en') {
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }

  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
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
/**
 * The letter a person or a shop is known by until they have a photo.
 *
 * The first letter of the first word, with the Arabic definite article dropped:
 * النور gives ن, not the bare alef, which at 14px in a circle reads as the digit
 * 1 rather than as a letter. A name that is not a string is read through
 * nameOf, so a translated name gives the letter of the language on screen.
 */
export function initialOf(name, fallback = 'د') {
  const text = (typeof name === 'string' ? name : nameOf(name)) || '';
  const word = text.trim().split(/\s+/)[0] || '';
  const bare = word.length >= 5 ? word.replace(/^ال/, '') : word;
  return [...(bare || fallback)][0] || fallback;
}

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
