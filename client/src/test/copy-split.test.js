import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { BASE_COPY } from '../lib/copy';
import { account } from '../lib/copy/account';
import { backoffice } from '../lib/copy/backoffice';
import { chat } from '../lib/copy/chat';
import { checkout } from '../lib/copy/checkout';
import { orders } from '../lib/copy/orders';
import { product } from '../lib/copy/product';
import { sellerImport } from '../lib/copy/sellerImport';
import { signin } from '../lib/copy/signin';

/**
 * The split holds, and it holds in the direction that matters.
 *
 * A surface's words are no longer in the entry chunk: they are registered when
 * that surface's chunk loads. The failure mode that buys is a storefront
 * component that reads a key nobody registered, which renders `checkout.title`
 * on the home page instead of failing. These tests are the guard: every key a
 * storefront file asks for must be in the entry dictionary, and every key
 * anywhere in the app must resolve once the surfaces are registered.
 */
const SURFACES = { account, backoffice, chat, checkout, orders, product, sellerImport, signin };

const ROOT = new URL('..', import.meta.url).pathname;
const KEY = /(?:^|[^\w.])(?:t|copyFor)\(\s*(?:'[a-z]{2}'\s*,\s*)?'([a-zA-Z][\w.]*)'/g;

/** The files the entry chunk carries: the storefront, its chrome and its state. */
const ENTRY = [
  'App.jsx',
  'components/home',
  'components/layout',
  'components/ui',
  'components/search',
  'components/notifications',
  'components/feedback',
  'components/CartDrawer.jsx',
  'components/BrandMark.jsx',
  'components/Reveal.jsx',
  'context',
  'lib',
];

function walk(target, found = []) {
  const path = join(ROOT, target);
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return found;
  if (stat.isFile()) {
    if (/\.(jsx?|js)$/.test(target) && !target.includes('.test.')) found.push(path);
    return found;
  }
  for (const entry of readdirSync(path)) {
    if (entry === 'node_modules') continue;
    walk(join(target, entry), found);
  }

  return found;
}

function keysIn(file) {
  const source = readFileSync(file, 'utf8');
  const keys = [];
  for (const match of source.matchAll(KEY)) keys.push(match[1]);

  return keys;
}

describe('the copy split', () => {
  it('keeps every word the storefront asks for in the entry dictionary', () => {
    const missing = [];

    for (const target of ENTRY) {
      for (const file of walk(target)) {
        /* The copy modules are the dictionary, not a reader of it. */
        if (file.includes('/lib/copy/')) continue;
        for (const key of keysIn(file)) {
          if (!BASE_COPY[key]) missing.push(`${key} (${file.replace(ROOT, '')})`);
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('does not carry a surface\'s words in the entry dictionary', () => {
    const carried = Object.keys(BASE_COPY).filter((key) => key.startsWith('bo.'));

    expect(carried).toEqual([]);
  });

  it('resolves every key the app asks for, once the surfaces are registered', () => {
    const all = { ...BASE_COPY, ...SURFACES.account, ...SURFACES.backoffice, ...SURFACES.chat, ...SURFACES.checkout, ...SURFACES.orders, ...SURFACES.product, ...SURFACES.sellerImport, ...SURFACES.signin };
    const missing = [];

    for (const file of walk('.')) {
      if (file.includes('/lib/copy/') || file.includes('/test/')) continue;
      for (const key of keysIn(file)) if (!all[key]) missing.push(`${key} (${file.replace(ROOT, '')})`);
    }

    expect(missing).toEqual([]);
  });
});
