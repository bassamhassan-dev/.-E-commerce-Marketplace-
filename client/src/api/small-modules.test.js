import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({
  API_BASE: 'http://api',
  getAccessToken: vi.fn(),
  request: vi.fn(),
}));

const api = await import('../lib/api');
const account = await import('./account');
const dashboard = await import('./dashboard');
const feedback = await import('./feedback');
const search = await import('./search');
const sellerImport = await import('./sellerImport');
const visualSearch = await import('./visualSearch');

beforeEach(() => {
  vi.resetAllMocks();
  api.request.mockResolvedValue({});
});

describe('the dashboards', () => {
  it('asks for the last fortnight unless told otherwise', async () => {
    api.request.mockResolvedValue({ dashboard: { today: {} } });

    expect(await dashboard.loadAdminDashboard()).toEqual({ today: {} });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/admin/dashboard?days=14');

    expect(await dashboard.loadSellerDashboard(30)).toEqual({ today: {} });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/seller/dashboard?days=30');
  });
});

describe('search suggestions', () => {
  it('maps the server rows to the rows the dropdown draws', async () => {
    api.request.mockResolvedValue({
      suggestions: [
        { type: 'product', id: 'p1', slug: 'shoe', label: { ar: 'حذاء', en: 'Shoe' } },
        { type: 'category', slug: 'home', label: { ar: 'البيت' } },
        { type: 'store', slug: 'nour', label: { ar: 'النور' } },
      ],
    });

    const answer = await search.fetchSuggestions('حذا');

    expect(api.request).toHaveBeenCalledWith('/api/v1/search/suggestions?q=' + encodeURIComponent('حذا'), {
      auth: false,
      signal: undefined,
    });
    expect(answer.ready).toBe(true);
    expect(answer.items).toEqual([
      { id: 'product:p1', type: 'product', slug: 'shoe', title: 'حذاء', sub: 'suggest.product' },
      { id: 'category:home', type: 'category', slug: 'home', title: 'البيت', sub: 'suggest.category' },
      { id: 'store:nour', type: 'store', slug: 'nour', title: 'النور', sub: 'suggest.store' },
    ]);
  });

  it('drops a row it cannot draw, and copes with an empty answer', async () => {
    api.request.mockResolvedValue({
      suggestions: [
        { type: 'product', slug: 'shoe' },
        { type: 'product', id: 'p1', slug: 'shoe', label: { ar: 'حذاء' } },
        { slug: 'no-type', label: { ar: 'x' } },
        { type: 'store', label: { ar: 'x' } },
        null,
      ],
    });

    const answer = await search.fetchSuggestions('x');
    expect(answer.items).toHaveLength(1);

    api.request.mockResolvedValue(null);
    expect(await search.fetchSuggestions('x')).toEqual({ items: [], ready: true });
  });

  it('passes the abort signal through', async () => {
    const controller = new AbortController();
    await search.fetchSuggestions('x', { signal: controller.signal });

    expect(api.request.mock.calls.at(-1)[1].signal).toBe(controller.signal);
  });
});

describe("the customer's own surface", () => {
  it('reads a page of orders and one order', async () => {
    api.request.mockResolvedValue({ orders: [], meta: { page: 1 } });
    expect(await account.loadOrders()).toEqual({ orders: [], meta: { page: 1 } });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/orders?page=1&limit=20');

    await account.loadOrders({ page: 2, limit: 5 });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/orders?page=2&limit=5');

    api.request.mockResolvedValue({ order: { id: 'o1' } });
    expect(await account.loadOrder('o/1')).toEqual({ id: 'o1' });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/orders/o%2F1');
  });

  it('writes and edits a review', async () => {
    api.request.mockResolvedValue({ review: { id: 'r1' } });

    expect(await account.createReview({ rating: 5 })).toEqual({ id: 'r1' });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/reviews', {
      method: 'POST',
      body: { rating: 5 },
    });

    await account.updateReview('r1', { rating: 4 });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/reviews/r1', {
      method: 'PATCH',
      body: { rating: 4 },
    });
  });

  it('reads the inbox, its counters and the badges', async () => {
    api.request.mockResolvedValue({ notifications: [] });
    await account.loadNotifications();
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/notifications?limit=20');

    await account.loadNotifications({ unread: true, limit: 5 });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/notifications?limit=5&unread=true');

    api.request.mockResolvedValue({ unread: 4 });
    expect(await account.loadUnreadCount()).toBe(4);
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/notifications/unread-count');

    api.request.mockResolvedValue({ badges: { bell: 1 } });
    expect(await account.loadBadges()).toEqual({ bell: 1 });

    await account.markNotificationRead('n/1');
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/notifications/n%2F1/read', {
      method: 'POST',
    });

    await account.markAllNotificationsRead();
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/notifications/read-all', {
      method: 'POST',
    });
  });

  it('links and unlinks google, sending only the token', async () => {
    api.request.mockResolvedValue({ user: { id: 'u1' } });

    expect(await account.linkGoogle('id-token')).toEqual({ id: 'u1' });
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/auth/google/link', {
      method: 'POST',
      body: { idToken: 'id-token' },
    });

    await account.unlinkGoogle();
    expect(api.request).toHaveBeenLastCalledWith('/api/v1/auth/google/link', { method: 'DELETE' });
  });
});

describe('feedback', () => {
  it('sends what the visitor wrote', async () => {
    api.request.mockResolvedValue({ id: 'f1' });

    expect(await feedback.sendFeedback({ body: 'x' })).toEqual({ id: 'f1' });
    expect(api.request).toHaveBeenCalledWith('/api/v1/feedback', {
      method: 'POST',
      body: { body: 'x' },
    });
  });
});

describe('the seller sheet', () => {
  it('refuses a file that is not there, and one the server would refuse', async () => {
    await expect(sellerImport.previewSheet(null)).rejects.toThrow('no-file');

    const huge = { size: sellerImport.SHEET_MAX_BYTES + 1, name: 'x.csv' };
    await expect(sellerImport.previewSheet(huge)).rejects.toThrow('FILE_TOO_LARGE');
    expect(api.request).not.toHaveBeenCalled();
  });

  it('sends the sheet as base64 without the data-url prefix', async () => {
    api.request.mockResolvedValue({ rows: [{ sku: 'a' }], summary: {}, aiUsed: true });

    const file = new File(['sku,name\na,حذاء\n'], 'stock.csv', { type: 'text/csv' });
    const answer = await sellerImport.previewSheet(file);

    expect(answer.rows).toEqual([{ sku: 'a' }]);
    const [url, options] = api.request.mock.calls.at(-1);
    expect(url).toBe('/api/v1/seller/import/preview');
    expect(options.method).toBe('POST');
    expect(options.timeout).toBe(120000);
    expect(options.body.fileName).toBe('stock.csv');
    expect(options.body.content.startsWith('data:')).toBe(false);
    expect(globalThis.Buffer.from(options.body.content, 'base64').toString()).toContain('sku,name');
  });

  it('commits the rows the seller kept', async () => {
    api.request.mockResolvedValue({ created: 2 });

    expect(await sellerImport.commitRows([{ sku: 'a' }])).toEqual({ created: 2 });
    expect(api.request).toHaveBeenCalledWith('/api/v1/seller/import/commit', {
      method: 'POST',
      body: { rows: [{ sku: 'a' }] },
      timeout: 120000,
    });
  });

  it('flattens the category tree for the picker, with the depth of each row', async () => {
    api.request.mockResolvedValue([
      {
        id: 'c1',
        slug: 'home',
        name: { ar: 'البيت', en: 'Home' },
        children: [
          { id: 'c2', slug: 'kitchen', name: { ar: 'المطبخ' }, children: [{ id: 'c3', slug: 'pots' }] },
          { id: 'no-name', slug: 'other' },
          null,
          { slug: 'no-id' },
        ],
      },
      null,
    ]);

    expect(await sellerImport.loadCategoryChoices()).toEqual([
      { id: 'c1', label: 'البيت', depth: 0 },
      { id: 'c2', label: 'المطبخ', depth: 1 },
      { id: 'c3', label: 'pots', depth: 2 },
      { id: 'no-name', label: 'other', depth: 1 },
    ]);
    expect(api.request).toHaveBeenCalledWith('/api/v1/categories', { auth: false });
  });

  it('copes with an answer that is not a list', async () => {
    api.request.mockResolvedValue({ tree: [] });
    expect(await sellerImport.loadCategoryChoices()).toEqual([]);
  });

  it('knows an excel file by its name', () => {
    expect(sellerImport.EXCEL.test('stock.XLSX')).toBe(true);
    expect(sellerImport.EXCEL.test('stock.xls')).toBe(true);
    expect(sellerImport.EXCEL.test('stock.csv')).toBe(false);
  });
});

describe('searching by photo', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubCanvas() {
    const context = {
      fillStyle: '',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toDataURL: () => 'data:image/jpeg;base64,QUJD',
    };
    vi.spyOn(document, 'createElement').mockReturnValue(canvas);
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          this.width = 2048;
          this.height = 1024;
          setTimeout(() => this.onload(), 0);
        }
        set src(value) {
          this._src = value;
        }
        get src() {
          return this._src;
        }
      },
    );
    return { canvas, context };
  }

  it('shrinks the photo to 1024 on its long edge, paints it white and sends jpeg', async () => {
    const { canvas, context } = stubCanvas();
    api.request.mockResolvedValue({
      described: 'حذاء رياضي',
      results: [{ product: { id: 'p1', slug: 'shoe', name: { ar: 'حذاء' }, variants: [] }, similarity: 91 }],
    });

    const file = new File(['x'], 'p.png', { type: 'image/png' });
    const answer = await visualSearch.searchByImage(file);

    expect(canvas.width).toBe(1024);
    expect(canvas.height).toBe(512);
    expect(context.fillStyle).toBe('#ffffff');
    expect(context.drawImage).toHaveBeenCalled();

    const [url, options] = api.request.mock.calls.at(-1);
    expect(url).toBe('/api/v1/search/by-image');
    expect(options.timeout).toBe(30000);
    expect(options.body).toEqual({ image: 'QUJD', mimeType: 'image/jpeg', limit: 12 });

    expect(answer.preview).toBe('data:image/jpeg;base64,QUJD');
    expect(answer.described).toBe('حذاء رياضي');
    expect(answer.items[0].similarity).toBe(91);
    expect(answer.items[0].card.id).toBe('p1');
  });

  it('reads a small photo at its own size', async () => {
    const { canvas } = stubCanvas();
    vi.stubGlobal(
      'Image',
      class {
        constructor() {
          this.width = 800;
          this.height = 600;
          setTimeout(() => this.onload(), 0);
        }
      },
    );
    api.request.mockResolvedValue({ results: [] });

    const answer = await visualSearch.searchByImage(new File(['x'], 'p.jpg', { type: 'image/jpeg' }));

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(answer.items).toEqual([]);
    expect(answer.described).toBeNull();
  });

  it('refuses a photo the browser cannot draw', async () => {
    stubCanvas();
    vi.stubGlobal(
      'Image',
      class {
        set src(value) {
          setTimeout(() => this.onerror(), 0);
        }
      },
    );

    await expect(
      visualSearch.searchByImage(new File(['x'], 'p.jpg', { type: 'image/jpeg' })),
    ).rejects.toThrow('not-image');
    expect(api.request).not.toHaveBeenCalled();
  });

  it('reads the photo for the preview before anything is sent', async () => {
    const preview = await visualSearch.previewOf(new File(['abc'], 'p.png', { type: 'image/png' }));

    expect(preview.startsWith('data:image/png;base64,')).toBe(true);
  });
});
