import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The page itself, as it ships: the boot script and the paths it fires are read
// from the same file the browser gets.
import html from '../../index.html?raw';

import { EARLY_BUDGET_MS, EARLY_MAX_WAIT_MS, earlyBody } from './early-data';
import { BOOT_CATEGORIES_PATH, BOOT_MERCH_PATH, BOOT_PRODUCTS_PATH } from '../api/catalog';
import { BOOT_SETTINGS_PATH, loadSiteSettings } from './site-settings';

/**
 * The reads the boot starts before the bundle exists, and the fallback that has
 * to be the normal path.
 *
 * Every test here is one of the four ways this can go: the promise is there, it
 * is absent, it failed, or it is slow. The slow one is the reason the timeout
 * exists at all, so it is tested on its own.
 */

function boot(entries) {
  window.__dokkanEarly = entries;
}

const settled = (body) => ({ promise: Promise.resolve(body), at: Date.now() });

const PRODUCT = {
  id: 'p1',
  slug: 'shoe',
  name: { ar: 'حذاء', en: 'Shoe' },
  categoryId: 'c1',
  store: { name: { ar: 'النور' }, slug: 'nour' },
  images: [{ url: 'img.jpg' }],
  inStock: true,
  variants: [{ id: 'v1', price: 25000, isActive: true }],
};

const TREE = [{ id: 'c1', slug: 'home-kitchen', name: { ar: 'البيت' }, children: [], productCount: 4 }];

beforeEach(() => {
  delete window.__dokkanEarly;
  delete globalThis.fetch;
});

afterEach(() => {
  vi.useRealTimers();
  delete window.__dokkanEarly;
  delete globalThis.fetch;
});

describe('the early reads', () => {
  it('hands over the body the boot already fetched, once', async () => {
    boot({ products: settled({ data: [PRODUCT], meta: { total: 1 } }) });

    expect(await earlyBody('products')).toEqual({ data: [PRODUCT], meta: { total: 1 } });
    // A second ask is a refetch, and a refetch goes to the network.
    expect(await earlyBody('products')).toBeNull();
  });

  it('says nothing when the boot never ran', async () => {
    expect(await earlyBody('products')).toBeNull();
    boot({});
    expect(await earlyBody('products')).toBeNull();
  });

  it('says nothing when the early read failed, so the caller fetches', async () => {
    boot({ products: { promise: Promise.reject(new Error('HTTP 502')), at: Date.now() } });

    expect(await earlyBody('products')).toBeNull();
  });

  it('uses a read that lands at 600ms instead of fetching it again', async () => {
    vi.useFakeTimers();
    let land;
    boot({ products: { promise: new Promise((done) => (land = done)), at: Date.now() } });

    const answer = earlyBody('products');
    setTimeout(() => land({ data: [PRODUCT] }), 600);
    await vi.advanceTimersByTimeAsync(600);

    // The live case: the boot fired the read, the app asks 90ms later, the API
    // answers at 600ms. That is inside the budget, so it is the answer, and no
    // second request is made.
    expect(await answer).toEqual({ data: [PRODUCT] });
  });

  it('gives up once the budget for a read is spent, and fetches', async () => {
    vi.useFakeTimers();
    boot({ products: { promise: new Promise(() => {}), at: Date.now() } });

    const answer = earlyBody('products');
    await vi.advanceTimersByTimeAsync(EARLY_MAX_WAIT_MS - 1);
    let done = false;
    answer.then(() => (done = true));
    await vi.advanceTimersByTimeAsync(1);

    expect(done).toBe(true);
    expect(await answer).toBeNull();
  });

  it('does not wait at all behind a read that has already spent its budget', async () => {
    vi.useFakeTimers();
    boot({
      products: { promise: new Promise(() => {}), at: Date.now() - EARLY_BUDGET_MS - 500 },
    });

    // No timer is advanced: a read fired two seconds ago is late, not nearly
    // there, and the caller fetches now rather than after another second.
    expect(await earlyBody('products')).toBeNull();
  });
});

describe('the grid on a page that boots with the reads', () => {
  /* The category tree is read once per visit, which is one module instance. A
     fresh import per test is a fresh visit. */
  let loadGrid;

  beforeEach(async () => {
    vi.resetModules();
    ({ loadGrid } = await import('../api/catalog'));
  });

  it('uses the early page and the early tree without asking the API again', async () => {
    boot({
      products: settled({ data: [PRODUCT], meta: { total: 186, page: 1, pages: 8 } }),
      categories: settled({ data: TREE }),
    });
    globalThis.fetch = vi.fn(async () => {
      throw new Error('the grid asked the network for what the boot already had');
    });

    const grid = await loadGrid();

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(grid.source).toBe('api');
    expect(grid.items).toHaveLength(1);
    expect(grid.total).toBe(186);
    expect(grid.chips).toHaveLength(1);
    expect(grid.chips[0].slug).toBe('home');
    expect(grid.chips[0].label.ar).toBe('البيت');
  });

  it('fetches both reads as it always did when the boot is missing', async () => {
    const asked = [];
    globalThis.fetch = vi.fn(async (url) => {
      asked.push(String(url));
      const body = String(url).includes('/categories') ? { data: TREE } : { data: [PRODUCT], meta: {} };
      return { ok: true, status: 200, json: async () => body };
    });

    const grid = await loadGrid();

    expect(grid.source).toBe('api');
    expect(asked.some((url) => url.endsWith(BOOT_PRODUCTS_PATH))).toBe(true);
    expect(asked.some((url) => url.endsWith(BOOT_CATEGORIES_PATH))).toBe(true);
  });

  it('takes a page that lands at 600ms instead of asking the API again', async () => {
    vi.useFakeTimers();
    let land;
    boot({
      products: { promise: new Promise((done) => (land = done)), at: Date.now() },
      categories: settled({ data: TREE }),
    });
    globalThis.fetch = vi.fn(async () => {
      throw new Error('the grid asked the network while the early page was still landing');
    });

    const grid = loadGrid();
    setTimeout(() => land({ data: [PRODUCT], meta: { total: 1 } }), 600);
    await vi.advanceTimersByTimeAsync(600);
    const answer = await grid;

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(answer.items).toHaveLength(1);
    expect(answer.total).toBe(1);
  });

  it('draws the shelves from the early rows without asking the API again', async () => {
    boot({
      merch: settled({
        data: [
          {
            id: 's1',
            key: 'picks',
            kind: 'products',
            title: { ar: 'مختارات' },
            products: [PRODUCT, { ...PRODUCT, id: 'p2', slug: 'shoe-two' }],
          },
        ],
      }),
    });
    globalThis.fetch = vi.fn(async () => {
      throw new Error('the shelves asked the network for what the boot already had');
    });

    const { loadSections } = await import('../api/catalog');
    const sections = await loadSections();

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(sections).toHaveLength(1);
    expect(sections[0].products).toHaveLength(2);
  });

  it('recovers with a real request when the early page failed', async () => {
    boot({ products: { promise: Promise.reject(new Error('HTTP 502')), at: Date.now() } });
    globalThis.fetch = vi.fn(async (url) => ({
      ok: true,
      status: 200,
      json: async () =>
        String(url).includes('/categories') ? { data: TREE } : { data: [PRODUCT], meta: { total: 1 } },
    }));

    const grid = await loadGrid();

    expect(grid.source).toBe('api');
    expect(grid.items).toHaveLength(1);
  });
});

describe('the settings on a page that boots with the reads', () => {
  it('uses the early row instead of asking again', async () => {
    boot({ settings: settled({ data: { settings: { siteName: { ar: 'دكان' } } } }) });
    globalThis.fetch = vi.fn(async () => {
      throw new Error('the settings asked the network for what the boot already had');
    });

    const row = await loadSiteSettings();

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(row).toEqual({ settings: { siteName: { ar: 'دكان' } } });
  });

  it('asks the API when the boot is missing', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ data: { settings: { siteName: { ar: 'دكان' } } } }),
    }));

    expect(await loadSiteSettings()).toEqual({ settings: { siteName: { ar: 'دكان' } } });
    expect(String(globalThis.fetch.mock.calls[0][0])).toContain(BOOT_SETTINGS_PATH);
  });
});

describe('the boot script and the app agree on the paths', () => {
  it.each([
    ['products', BOOT_PRODUCTS_PATH],
    ['settings', BOOT_SETTINGS_PATH],
    ['categories', BOOT_CATEGORIES_PATH],
    ['merch', BOOT_MERCH_PATH],
  ])('index.html fires the %s path the app builds', (_key, path) => {
    expect(html).toContain(`'${path}'`);
  });
});
