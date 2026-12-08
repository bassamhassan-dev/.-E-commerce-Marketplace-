import { useCallback } from 'react';

import { useLanguage } from '../../stores/language';
import { arabicCount } from '../format';
import { account } from './account';
import { app } from './app';
import { backoffice } from './backoffice';
import { cart } from './cart';
import { chat } from './chat';
import { dialogs } from './dialogs';
import { checkout } from './checkout';
import { footer } from './footer';
import { header } from './header';
import { home } from './home';
import { orders } from './orders';
import { photoSearch } from './photoSearch';
import { product } from './product';
import { signin } from './signin';
import { sellerImport } from './sellerImport';
import { shell } from './shell';

/**
 * The words the page says itself.
 *
 * Everything the shop sells arrives from the API as { ar, en } and is read
 * through `nameOf`. This is the other half: the chrome, the buttons, the empty
 * states and the errors, which belong to the client and had only ever been
 * written in Arabic.
 *
 * Both languages sit side by side under one key, so a reviewer reads the pair
 * together and a missing English line is visible as a gap rather than a screen
 * that quietly falls back. `{name}` placeholders are filled from the second
 * argument.
 */
const COPY = {
  ...account,
  ...shell,
  ...backoffice,
  ...sellerImport,
  ...header,
  ...footer,
  ...home,
  ...app,
  ...cart,
  ...checkout,
  ...chat,
  ...dialogs,
  ...product,
  ...photoSearch,
  ...orders,
  ...signin,
};

function fill(text, values) {
  if (!values) return text;

  return text.replace(/\{(\w+)\}/g, (whole, name) =>
    values[name] === undefined ? whole : String(values[name]),
  );
}

/**
 * English counts need a singular form and Arabic does not: "1 piece" is the
 * same shape as "1 قطعة", and "1 pieces" is simply wrong. A line that counts
 * something carries an optional `enOne` beside its `en`, used when the count is
 * one. Arabic strings are never touched by this.
 */
/**
 * A counted line, in the language being read.
 *
 * English needs two forms and Arabic needs four, and the shop already has the
 * Arabic helper for that. A row whose `ar` is an object of the four forms is
 * counted through `arabicCount`; anything else is read as written. The English
 * side keeps its single `enOne` beside `en`, used when the count is one.
 */
function arabicLine(row, values) {
  if (typeof row.ar === 'string') return row.ar;

  return arabicCount(values.count, row.ar);
}

function englishLine(row, values) {
  const text = row.en || row.ar;
  if (!row.enOne || !values) return text;

  return String(values.count) === '1' ? row.enOne : text;
}

/** One line of copy, outside a component: for a title, a document.title, a file. */
export function copyFor(lang, key, values) {
  const row = COPY[key];
  if (!row) return key;

  return fill(lang === 'en' ? englishLine(row, values) : arabicLine(row, values), values);
}

export function useCopy() {
  const lang = useLanguage((state) => state.lang);

  return useCallback((key, values) => copyFor(lang, key, values), [lang]);
}
