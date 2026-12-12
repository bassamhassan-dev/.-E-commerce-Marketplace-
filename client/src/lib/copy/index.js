import { useCallback } from 'react';

import { useLanguage } from '../../stores/language';
import { arabicCount } from '../format';
import { app } from './app';
import { cart } from './cart';
import { dialogs } from './dialogs';
import { footer } from './footer';
import { header } from './header';
import { home } from './home';
import { photoSearch } from './photoSearch';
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
  ...shell,
  ...header,
  ...footer,
  ...home,
  ...app,
  ...cart,
  ...dialogs,
  ...photoSearch,
};

/**
 * The words a surface brings with it.
 *
 * Everything above is the storefront's own chrome and is in the entry chunk.
 * The back office, checkout, the chat, an order and the sign-in screen are
 * their own chunks, and their words are far larger than the storefront's: the
 * back office alone is 127KB of Arabic and English that a shopper never reads.
 * A surface registers its dictionary when its chunk loads, so the strings
 * arrive with the screen that says them and the home page carries none of them.
 */
const SURFACE = {};

export function registerCopy(...dictionaries) {
  for (const dictionary of dictionaries) Object.assign(SURFACE, dictionary);
}

/** The storefront's dictionary. Exported for the guard test: nothing more may
 *  be needed by anything the home page draws. */
export const BASE_COPY = COPY;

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
  const row = SURFACE[key] || COPY[key];
  if (!row) return key;

  return fill(lang === 'en' ? englishLine(row, values) : arabicLine(row, values), values);
}

export function useCopy() {
  const lang = useLanguage((state) => state.lang);

  return useCallback((key, values) => copyFor(lang, key, values), [lang]);
}
