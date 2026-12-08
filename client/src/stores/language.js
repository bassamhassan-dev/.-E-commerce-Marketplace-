import { create } from 'zustand';

import { setCurrentLanguage } from '../lib/format';

/**
 * The language: Arabic (the shop's own) or English.
 *
 * A visitor's choice is stored and wins from then on, like the theme. Unlike the
 * theme there is no operating-system preference to fall back to: the shop speaks
 * Arabic until someone asks for English.
 *
 * Two things have to happen before the first paint, which is why `index.html`
 * carries a small inline script: the document's `lang` and `dir` are set there
 * from the stored choice, so an English visitor never sees the page painted
 * right-to-left for a frame and then jump. This store takes over after mount.
 */

const STORAGE_KEY = 'dokkan-lang';

export function readLanguage() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'en' || stored === 'ar' ? stored : 'ar';
  } catch {
    return 'ar';
  }
}

/** Writes the language onto <html>, where the layout reads it. */
export function applyLanguage(lang) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'en' ? 'ltr' : 'rtl';
  // The helpers that read a {ar, en} value are not components, so they need to
  // know too.
  setCurrentLanguage(lang);
}

applyLanguage(readLanguage());

export const useLanguage = create((set) => ({
  lang: readLanguage(),
  setLang: (lang) => {
    const next = lang === 'en' ? 'en' : 'ar';
    applyLanguage(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode: the page still switches, it just will not be remembered */
    }
    set({ lang: next });
  },
  toggle: () =>
    set((current) => {
      const next = current.lang === 'en' ? 'ar' : 'en';
      applyLanguage(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* as above */
      }
      return { lang: next };
    }),
}));

export { STORAGE_KEY };
