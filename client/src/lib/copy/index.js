import { useCallback } from 'react';

import { useLanguage } from '../../stores/language';
import { app } from './app';
import { cart } from './cart';
import { chat } from './chat';
import { dialogs } from './dialogs';
import { checkout } from './checkout';
import { footer } from './footer';
import { header } from './header';
import { home } from './home';
import { orders } from './orders';
import { product } from './product';
import { signin } from './signin';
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
  ...checkout,
  ...chat,
  ...dialogs,
  ...product,
  ...orders,
  ...signin,
};

function fill(text, values) {
  if (!values) return text;

  return text.replace(/\{(\w+)\}/g, (whole, name) =>
    values[name] === undefined ? whole : String(values[name]),
  );
}

/** One line of copy, outside a component: for a title, a document.title, a file. */
export function copyFor(lang, key, values) {
  const row = COPY[key];
  if (!row) return key;

  return fill(lang === 'en' ? row.en || row.ar : row.ar, values);
}

export function useCopy() {
  const lang = useLanguage((state) => state.lang);

  return useCallback((key, values) => copyFor(lang, key, values), [lang]);
}
