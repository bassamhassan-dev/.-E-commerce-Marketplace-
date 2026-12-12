import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ API_BASE: 'http://api', request: vi.fn() }));

const { request } = await import('../lib/api');
const catalog = await import('./catalog');

/** One canned fetch answer, per URL, in the order the code asks for them. */
function serve(routes) {
  globalThis.fetch = vi.fn(async (url) => {
    const key = Object.keys(routes).find((pattern) => String(url).includes(pattern));
    if (!key) throw new Error('no route for ' + url);
    const body = routes[key];
    if (body instanceof Error) throw body;
    return { ok: true, status: 200, json: async () => body };
  });
}

const PRODUCT = (over = {}) => ({
  id: 'p1',
  slug: 'shoe',
  name: { ar: 'حذاء', en: 'Shoe' },
  categoryId: 'c1',
  store: { name: { ar: 'النور' }, slug: 'nour' },
  images: [{ url: 'img.jpg' }],
  inStock: true,
  variants: [
    { id: 'v2', price: 40000, compareAtPrice: 60000, isActive: true },
    { id: 'v1', price: 25000, compareAtPrice: 50000, isActive: true },
    { id: 'v3', price: 10000, isActive: false },
  ],
  ...over,
});

const TREE = [
  { id: 'c1', slug: 'home-kitchen', name: { ar: 'البيت' }, children: [], productCount: 4 },
  { id: 'c2', slug: 'empty', name: { ar: 'فاضي' }, children: [], productCount: 0 },
];

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  delete globalThis.fetch;
});

describe('the grid', () => {
  it('asks the server for the page, the filter and the words typed', async () => {
    serve({
      '/api/v1/products?': { data: [PRODUCT()], meta: { total: 30, page: 2, pages: 2 } },
      '/api/v1/categories': { data: TREE },
    });

    const grid = await catalog.loadGrid({ category: 'home', store: 'nour', q: '  حذاء ', page: 2, sort: 'price' });

    const asked = String(globalThis.fetch.mock.calls[0][0]);
    expect(asked).toContain('limit=24');
    expect(asked).toContain('page=2');
    expect(asked).toContain('sort=price');
    expect(asked).toContain('category=home-and-kitchen');
    expect(asked).toContain('store=nour');
    expect(asked).toContain('q=' + encodeURIComponent('حذاء').replace(/%20/g, '+'));
    expect(grid).toMatchObject({ source: 'api', total: 30, page: 2, pages: 2, storeName: { ar: 'النور' } });
  });

  it('leaves the whole-catalogue filter out of the query', async () => {
    serve({
      '/api/v1/products?': { data: [], meta: {} },
      '/api/v1/categories': { data: [] },
    });

    await catalog.loadGrid({ category: 'all' });

    expect(String(globalThis.fetch.mock.calls[0][0])).not.toContain('category=');
  });

  it('builds a card that buys the cheapest option actually on sale', async () => {
    serve({
      '/api/v1/products?': { data: [PRODUCT()], meta: { total: 1, page: 1, pages: 1 } },
      '/api/v1/categories': { data: TREE },
    });

    const [card] = (await catalog.loadGrid()).items;

    expect(card).toMatchObject({
      id: 'p1',
      slug: 'shoe',
      title: 'حذاء',
      cat: 'home',
      catLabel: 'البيت',
      img: 'img.jpg',
      price: 250,
      old: 600,
      variantId: 'v1',
      live: true,
    });
  });

  it('names a sold-out product, and draws a placeholder photo when it has none', async () => {
    serve({
      '/api/v1/products?': { data: [PRODUCT({ inStock: false, images: [], variants: [] })], meta: {} },
      '/api/v1/categories': { data: TREE },
    });

    const [card] = (await catalog.loadGrid()).items;

    expect(card.badge).toBeTruthy();
    expect(card.variantId).toBeNull();
    expect(card.price).toBe(0);
    expect(card.img).toContain('res.cloudinary.com');
  });

  it('offers only the chips that have something behind them, once each', async () => {
    serve({
      '/api/v1/products?': { data: [], meta: {} },
      '/api/v1/categories': { data: [...TREE, { id: 'c3', slug: 'home-and-kitchen', name: { ar: 'البيت' }, productCount: 2 }] },
    });

    const { chips } = await catalog.loadGrid();

    expect(chips.map((chip) => chip.slug)).toEqual(['home']);
  });

  it('says the grid did not load instead of showing products that cannot be bought', async () => {
    serve({ '/api/v1/products?': new Error('HTTP 500') });

    const grid = await catalog.loadGrid();

    expect(grid.source).toBe('error');
    expect(grid.items).toEqual([]);
    expect(grid.error).toBeTruthy();
  });

  it('takes the items a page-shaped answer carries', async () => {
    serve({
      '/api/v1/products?': { data: { items: [PRODUCT()] }, meta: { total: 1 } },
      '/api/v1/categories': { data: TREE },
    });

    expect((await catalog.loadGrid()).items).toHaveLength(1);
  });
});

describe('the product page', () => {
  it('turns the API product into the page, with every option and its price', async () => {
    serve({
      '/api/v1/products/shoe': { data: { product: { ...PRODUCT(), description: { ar: 'وصف' }, variants: [{ id: 'v1', sku: 'S1', price: 25000, compareAtPrice: 50000, inStock: true, attributes: { color: 'أحمر', size: '42' } }] } } },
      '/api/v1/categories': { data: TREE },
    });

    const { product, source } = await catalog.loadProduct('shoe');

    expect(source).toBe('api');
    expect(product).toMatchObject({ title: 'حذاء', price: 250, old: 500, cat: 'home', storeSlug: 'nour', description: 'وصف', inStock: true });
    expect(product.variants[0]).toMatchObject({ label: 'أحمر • 42', price: 250, inStock: true });
  });

  it('reads the cheapest live option when the API sends no price of its own', async () => {
    serve({
      '/api/v1/products/shoe': { data: PRODUCT({ price: undefined }) },
      '/api/v1/categories': { data: TREE },
    });

    const { product } = await catalog.loadProduct('shoe');

    expect(product.price).toBe(250);
  });

  it('still draws the page when the category tree cannot be read', async () => {
    /* A fresh module: the tree is kept for the visit, so this file's earlier
       reads would otherwise answer for a read that is meant to fail here. */
    vi.resetModules();
    serve({
      '/api/v1/products/shoe': { data: PRODUCT() },
      '/api/v1/categories': new Error('HTTP 500'),
    });
    const fresh = await import('./catalog');

    const { product } = await fresh.loadProduct('shoe');

    expect(product.cat).toBe('all');
    expect(product.catLabel).toEqual({ ar: 'النور' });
  });

  it('falls back to the prototype page for a sample product, and says so', async () => {
    serve({ '/api/v1/products/g1': new Error('HTTP 404') });

    const { product, source, error } = await catalog.loadProduct('g1');

    expect(source).toBe('sample');
    expect(product.live).toBe(false);
    expect(error).toBeTruthy();
  });

  it('returns no product when the slug is unknown and the API is down', async () => {
    serve({ '/api/v1/products/nope': new Error('HTTP 500') });

    const { product, source } = await catalog.loadProduct('nope');

    expect(product).toBeNull();
    expect(source).toBeNull();
  });
});

describe('the homepage blocks', () => {
  it('keeps the shelves the server says are worth drawing', async () => {
    const card = { id: 'p1', name: { ar: 'حذاء' }, price: { amount: 25000 }, image: { url: 'i.jpg' } };
    serve({
      '/api/v1/merch': {
        data: [
          { id: 's1', key: 'a', kind: 'products', title: { ar: 'مختارات' }, products: [card, card] },
          { id: 's2', key: 'b', kind: 'products', products: [card] },
          { id: 's3', key: 'c', kind: 'stores', stores: [{ slug: 'x', name: { ar: 'متجر' } }, { slug: 'y', name: { ar: 'تاني' } }] },
          { id: 's4', key: 'd', kind: 'categories', categories: [{ slug: 'z', name: { ar: 'قسم' } }] },
        ],
      },
    });

    const sections = await catalog.loadSections();

    expect(sections.map((section) => section.id)).toEqual(['s1', 's3']);
    expect(sections[0].title).toBe('مختارات');
    expect(sections[0].products[0]).toMatchObject({ id: 'p1', price: 250 });
  });

  it('says a shelf did not load rather than drawing an empty one', async () => {
    serve({ '/api/v1/merch': new Error('HTTP 500') });

    await expect(catalog.loadSections()).rejects.toThrow();
  });

  it('reads the strip, and gives nothing back when it fails', async () => {
    serve({ '/api/v1/merch/strip': { data: { products: [{ name: { ar: 'حذاء' } }, { name: null }], counts: { products: 4 } } } });
    expect(await catalog.loadStrip()).toEqual({ products: [{ name: { ar: 'حذاء' } }], counts: { products: 4 } });

    serve({ '/api/v1/merch/strip': new Error('down') });
    expect(await catalog.loadStrip()).toBeNull();
  });

  it('reads the street, dropping a shop with nothing to stand in its doorway', async () => {
    serve({
      '/api/v1/merch/street': {
        data: [
          { store: { name: { ar: 'النور' } }, product: { image: { url: 'i.jpg' } } },
          { store: { name: null }, product: { image: { url: 'i.jpg' } } },
          { store: { name: { ar: 'بدون' } }, product: null },
        ],
      },
    });

    expect(await catalog.loadStreet()).toHaveLength(1);

    serve({ '/api/v1/merch/street': new Error('down') });
    expect(await catalog.loadStreet()).toEqual([]);
  });

  it('reads the window, and gives nothing when it is switched off', async () => {
    serve({ '/api/v1/merch/window': { data: { line: { ar: 'سطر' }, products: [{ image: { url: 'a' } }, { image: null }] } } });
    expect(await catalog.loadBrandWindow()).toEqual({ line: 'سطر', photos: [{ image: { url: 'a' } }] });

    serve({ '/api/v1/merch/window': { data: { line: { ar: 'سطر' }, isActive: false } } });
    expect(await catalog.loadBrandWindow()).toBeNull();

    serve({ '/api/v1/merch/window': { data: { line: null } } });
    expect(await catalog.loadBrandWindow()).toBeNull();
  });

  it('reads the promo rail, with the offer and the category it opens', async () => {
    serve({
      '/api/v1/promos?placement=rail': {
        data: [
          {
            id: 'pr1',
            tone: 'gold',
            image: { url: 'i.jpg', alt: 'صورة' },
            kicker: { ar: 'خصم' },
            title: { ar: 'عرض' },
            sub: { ar: 'تفاصيل' },
            offer: { label: { ar: 'وفّر' }, value: { ar: '٢٠٪' } },
            target: { kind: 'category', slug: 'home' },
          },
          { id: 'pr2', title: {} },
        ],
      },
    });

    const promos = await catalog.loadPromos();

    expect(promos).toHaveLength(1);
    expect(promos[0]).toMatchObject({ id: 'pr1', tone: 'gold', title: 'عرض', category: 'home', offer: { label: 'وفّر', value: '٢٠٪' } });
    expect(String(globalThis.fetch.mock.calls[0][0])).toContain('placement=rail');
  });

  it('has no rail at all when the server sends none', async () => {
    serve({ '/api/v1/promos': { data: [] } });
    expect(await catalog.loadPromos()).toBeNull();
  });
});

describe('the pages a shared link names', () => {
  it('reads pages one to the one asked for, and stops at the last page', async () => {
    let call = 0;
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/v1/categories')) return { ok: true, json: async () => ({ data: TREE }) };
      call += 1;
      return {
        ok: true,
        json: async () => ({ data: [PRODUCT({ id: 'p' + call })], meta: { total: 2, page: call, pages: 2 } }),
      };
    });

    const result = await catalog.loadGridUpTo({ upTo: 5 });

    expect(result.items.map((item) => item.id)).toEqual(['p1', 'p2']);
    expect(result.page).toBe(2);
  });
});

describe('the wishlist', () => {
  it('reads the list back as the same cards the grid builds', async () => {
    serve({ '/api/v1/categories': { data: TREE } });
    request.mockResolvedValue({ products: [PRODUCT()] });

    const cards = await catalog.loadWishlist();

    expect(request).toHaveBeenCalledWith('/api/v1/wishlist');
    expect(cards[0]).toMatchObject({ id: 'p1', price: 250 });
  });

  it('tries the list once more when the session has not landed yet', async () => {
    vi.useFakeTimers();
    serve({ '/api/v1/categories': { data: TREE } });
    request.mockRejectedValueOnce({ status: 401 }).mockResolvedValue({ products: [PRODUCT()] });

    const pending = catalog.loadWishlist();
    await vi.advanceTimersByTimeAsync(500);
    const cards = await pending;

    expect(request).toHaveBeenCalledTimes(2);
    expect(cards).toHaveLength(1);
    vi.useRealTimers();
  });

  it('passes a real failure on rather than showing an empty list', async () => {
    serve({ '/api/v1/categories': { data: TREE } });
    request.mockRejectedValue({ status: 500 });

    await expect(catalog.loadWishlist()).rejects.toBeTruthy();
  });

  it('adds and removes, answering with the new count', async () => {
    request.mockResolvedValueOnce({ count: 3 });
    expect(await catalog.addToWishlist('p1')).toBe(3);
    expect(request).toHaveBeenLastCalledWith('/api/v1/wishlist/p1', { method: 'POST' });

    request.mockResolvedValueOnce({});
    expect(await catalog.removeFromWishlist('p1')).toBe(0);
    expect(request).toHaveBeenLastCalledWith('/api/v1/wishlist/p1', { method: 'DELETE' });
  });

  it('builds cards for products another endpoint found', async () => {
    serve({ '/api/v1/categories': { data: TREE } });

    const cards = await catalog.cardsFromProducts([PRODUCT()]);

    expect(cards[0]).toMatchObject({ id: 'p1', cat: 'home' });
  });
});

describe('the category tree', () => {
  /* The tree is the one read every screen shares, and each screen used to ask
     for it on the same cold load: twice on a home page, three times on a
     product page. A duplicate request is invisible on screen and shows up only
     in the waterfall, so it is held here. */
  it('is read once for the whole visit, however many screens ask', async () => {
    vi.resetModules();
    serve({
      '/api/v1/products?': { data: [PRODUCT()], meta: { total: 1, page: 1, pages: 1 } },
      '/api/v1/categories': { data: TREE },
    });
    const fresh = await import('./catalog');

    await fresh.loadGrid({});
    await fresh.loadGrid({ sort: 'best_selling' });
    await fresh.cardsFromProducts([]);

    const treeReads = globalThis.fetch.mock.calls.filter(([url]) =>
      String(url).includes('/api/v1/categories'),
    );
    expect(treeReads).toHaveLength(1);
  });

  it('asks again after a failed read, instead of inheriting the failure', async () => {
    vi.resetModules();
    let treeReads = 0;
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('/api/v1/categories')) {
        treeReads += 1;
        if (treeReads === 1) return { ok: false, status: 500, json: async () => null };
        return { ok: true, status: 200, json: async () => ({ data: TREE }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: [PRODUCT()], meta: { total: 1, page: 1, pages: 1 } }),
      };
    });
    const fresh = await import('./catalog');

    const first = await fresh.loadGrid({});
    expect(first.chips).toEqual([]);

    const second = await fresh.loadGrid({});
    expect(second.chips.map((chip) => chip.slug)).toEqual(['home']);
    expect(treeReads).toBe(2);
  });
});
