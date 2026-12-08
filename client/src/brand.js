import { readLanguage } from './stores/language';

/**
 * THE STORE NAME LIVES HERE AND NOWHERE ELSE.
 *
 * Every mention of the name in the UI (header, footer, page title, brand-book
 * modal, empty states) reads it from this object, so renaming the store is a
 * two-line edit. `latin` is the wordmark set under the Arabic name in Archivo.
 */
export const BRAND = {
  name: 'دكان',
  latin: 'DOKKAN',
};

/**
 * The name as the page in front of the reader spells it.
 *
 * The wordmark is Arabic. A sentence in English that says "Sell on دكان" is
 * half a translation, so the Latin name stands in for it there.
 */
export function brandName() {
  return readLanguage() === 'en' ? 'Dokkan' : BRAND.name;
}
