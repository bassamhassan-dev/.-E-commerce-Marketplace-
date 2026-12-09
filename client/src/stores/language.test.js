import { beforeEach, describe, expect, it } from 'vitest';

import { currentLang } from '../lib/format';
import { STORAGE_KEY, applyLanguage, readLanguage, useLanguage } from './language';

beforeEach(() => {
  window.localStorage.clear();
  useLanguage.getState().setLang('ar');
  window.localStorage.clear();
});

describe('the language store', () => {
  it('speaks Arabic until someone asks for English', () => {
    expect(readLanguage()).toBe('ar');
    window.localStorage.setItem(STORAGE_KEY, 'fr');
    expect(readLanguage()).toBe('ar');
  });

  it('switches the page direction, the helpers and the stored choice together', () => {
    useLanguage.getState().setLang('en');

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(currentLang()).toBe('en');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en');
    expect(readLanguage()).toBe('en');

    useLanguage.getState().setLang('ar');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('toggles back and forth, and treats anything unknown as Arabic', () => {
    useLanguage.getState().toggle();
    expect(useLanguage.getState().lang).toBe('en');
    useLanguage.getState().toggle();
    expect(useLanguage.getState().lang).toBe('ar');
    useLanguage.getState().setLang('klingon');
    expect(useLanguage.getState().lang).toBe('ar');
  });

  it('applies a language onto the document', () => {
    applyLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    applyLanguage('ar');
  });
});
