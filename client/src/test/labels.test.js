import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { account } from '../lib/copy/account';
import { app } from '../lib/copy/app';
import { backoffice } from '../lib/copy/backoffice';
import { cart } from '../lib/copy/cart';
import { chat } from '../lib/copy/chat';
import { checkout } from '../lib/copy/checkout';
import { dialogs } from '../lib/copy/dialogs';
import { footer } from '../lib/copy/footer';
import { header } from '../lib/copy/header';
import { home } from '../lib/copy/home';
import { orders } from '../lib/copy/orders';
import { photoSearch } from '../lib/copy/photoSearch';
import { product } from '../lib/copy/product';
import { returns } from '../lib/copy/returns';
import { sellerImport } from '../lib/copy/sellerImport';
import { shell } from '../lib/copy/shell';
import { signin } from '../lib/copy/signin';
import { HOME_SECTIONS } from '../lib/site-settings';

/**
 * A guard for the one class of bug a translator never sees: a copy key, an
 * enum or a snake_case identifier reaching the screen. `bo.ad.sec.ticker` sat in
 * the back-office section list for a while because the row rendered the key
 * instead of translating it, and nothing failed.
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
  ...returns,
  ...signin,
};

/* A key read as a label looks like dotted lowerCamel: bo.ad.sec.ticker,
   order.status, sellerImport.row. A real sentence never does. */
const LOOKS_LIKE_A_KEY = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;
const LOOKS_LIKE_AN_IDENTIFIER = /^[a-z0-9]+(_[a-z0-9]+)+$|^[a-z]+([A-Z][a-z0-9]+)+$/;

function sourceFiles(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'test') continue;
    /* A test that deliberately asks for a missing key is not a component. */
    if (entry.includes('.test.')) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      sourceFiles(path, found);
      continue;
    }
    if (/\.(jsx?|tsx?)$/.test(entry)) found.push(path);
  }
  return found;
}

const SRC = resolve(import.meta.dirname, '..');

describe('no copy key reaches the screen', () => {
  it('every key a component asks for exists in both languages', () => {
    const asked = new Set();
    for (const file of sourceFiles(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bt\(\s*'([^']+)'/g)) asked.add(match[1]);
      for (const match of text.matchAll(/copyFor\(\s*'[a-z]{2}'\s*,\s*'([^']+)'/g)) {
        asked.add(match[1]);
      }
    }

    expect(asked.size).toBeGreaterThan(300);
    const missing = [...asked].filter((key) => !COPY[key]);
    expect(missing).toEqual([]);
  });

  it('no line in the dictionary is a key, an identifier, or blank', () => {
    /* A counted line holds its Arabic forms in an object, one per plural
       category, and its English in en/enOne. Both shapes are checked the same
       way: every string that can reach the screen has to read like a sentence. */
    const stringsOf = (value) => {
      if (typeof value === 'string') return [value];
      if (value && typeof value === 'object') return Object.values(value);
      return [];
    };

    const bad = [];
    for (const [key, row] of Object.entries(COPY)) {
      for (const lang of ['ar', 'en', 'enOne']) {
        /* enOne only exists on a counted line, so a plain line has no such gap. */
        if (lang === 'enOne' && row?.enOne === undefined) continue;
        const values = stringsOf(row?.[lang]);
        if (!values.length) {
          bad.push(`${key}.${lang} is empty`);
          continue;
        }
        for (const value of values) {
          if (typeof value !== 'string' || !value.trim()) {
            bad.push(`${key}.${lang} is empty`);
            continue;
          }
          if (LOOKS_LIKE_A_KEY.test(value) || LOOKS_LIKE_AN_IDENTIFIER.test(value)) {
            bad.push(`${key}.${lang} reads as an identifier: ${value}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('every home section carries a name a person would recognise', () => {
    for (const section of HOME_SECTIONS) {
      expect(COPY[section.label], section.key).toBeTruthy();
      expect(COPY[section.label].ar).not.toBe(section.label);
      expect(COPY[section.label].en).not.toBe(section.label);
    }
  });
});
