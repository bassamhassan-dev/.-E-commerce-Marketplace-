/**
 * Text the way a buyer types it, not the way it is stored.
 *
 * Arabic is the reason this exists. The same word has several spellings that
 * everyone treats as one: alef with or without a hamza, taa marbuta against
 * haa, alef maqsura against yaa, and the diacritics almost nobody types. A
 * search that insists on the stored spelling is a search that fails on the
 * buyer's phone keyboard.
 */

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ARABIC_INDIC = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;

function toLatinDigits(value) {
  return value
    .replace(ARABIC_INDIC, (digit) => String(digit.codePointAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC, (digit) => String(digit.codePointAt(0) - 0x06f0));
}

/** Lower case, no diacritics, one spelling per letter, single spaces. */
export function normalizeSearchText(value) {
  return toLatinDigits(String(value ?? ''))
    .toLowerCase()
    .replace(DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The trigrams of a normalised string, space padded so word edges count too.
 * They are what makes a near miss findable: "مكتبا" and "مكتبه" share most of
 * their trigrams while sharing no substring at all.
 */
export function trigramsOf(value) {
  const padded = ` ${normalizeSearchText(value)} `;
  const trigrams = new Set();

  for (let index = 0; index < padded.length - 2; index += 1) {
    trigrams.add(padded.slice(index, index + 3));
  }

  return [...trigrams];
}

/** The stored form of a document's searchable text, kept in step on every save. */
export function buildSearchDoc(texts) {
  const text = normalizeSearchText(
    texts
      .filter(Boolean)
      .map((value) =>
        typeof value === 'object' ? [value.ar, value.en].filter(Boolean).join(' ') : value,
      )
      .join(' '),
  );

  return { text, trigrams: trigramsOf(text) };
}
