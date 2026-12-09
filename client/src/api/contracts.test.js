import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What each client call sends: the verb, the path, the body. A renamed route or
 * a wrong verb here is a screen that silently talks to nothing, and the server
 * suite cannot see it.
 */
vi.mock('../lib/api', () => ({ request: vi.fn(), API_BASE: 'http://api.test' }));

const { request } = await import('../lib/api');
const account = await import('./account');
const orders = await import('./orders');
const feedback = await import('./feedback');
const catalog = await import('./catalog');
const search = await import('./search');

beforeEach(() => {
  request.mockReset();
  request.mockResolvedValue({});
});

const last = () => request.mock.calls.at(-1);

describe('the buyer\'s orders and cart', () => {
  it('reads and writes the cart', async () => {
    request.mockResolvedValue({ cart: { id: 'c' } });

    expect(await orders.loadCart()).toEqual({ id: 'c' });
    expect(last()[0]).toBe('/api/v1/cart');

    await orders.addToCart({ productId: 'p', variantId: 'v' });
    expect(last()).toEqual(['/api/v1/cart/items', { method: 'POST', body: { productId: 'p', variantId: 'v', quantity: 1 } }]);

    await orders.updateCartLine('l1', 3);
    expect(last()).toEqual(['/api/v1/cart/items/l1', { method: 'PATCH', body: { quantity: 3 } }]);

    await orders.removeCartLine('l1');
    expect(last()).toEqual(['/api/v1/cart/items/l1', { method: 'DELETE' }]);

    await orders.clearCart();
    expect(last()).toEqual(['/api/v1/cart', { method: 'DELETE' }]);
  });

  it('quotes a cart with or without a coupon, and asks about a coupon on its own', async () => {
    request.mockResolvedValue({ quote: { total: 1 }, coupon: { code: 'X' } });

    await orders.quoteCart('cairo');
    expect(last()[1].body).toEqual({ governorate: 'cairo' });

    await orders.quoteCart('cairo', 'SAVE10');
    expect(last()[1].body).toEqual({ governorate: 'cairo', couponCode: 'SAVE10' });

    expect(await orders.quoteCoupon('SAVE10')).toEqual({ code: 'X' });
    expect(last()).toEqual(['/api/v1/coupons/quote', { method: 'POST', body: { code: 'SAVE10' } }]);
  });

  it('sends the idempotency key with the order, and only the address it was given', async () => {
    request.mockResolvedValue({ order: { id: 'o1' } });

    const order = await orders.placeOrder({
      addressId: 'a1',
      contactPhone: '0101',
      note: 'n',
      idempotencyKey: 'key-1',
    });

    const [path, init] = last();
    expect(order).toEqual({ id: 'o1' });
    expect(path).toBe('/api/v1/orders');
    expect(init.headers).toEqual({ 'Idempotency-Key': 'key-1' });
    expect(init.body).toEqual({ contactPhone: '0101', note: 'n', addressId: 'a1' });
    expect('address' in init.body).toBe(false);
    expect('couponCode' in init.body).toBe(false);

    await orders.placeOrder({
      address: { street: 's' },
      contactPhone: '0101',
      couponCode: 'SAVE10',
      idempotencyKey: 'key-2',
    });
    expect(last()[1].body).toMatchObject({ address: { street: 's' }, couponCode: 'SAVE10' });
    expect('addressId' in last()[1].body).toBe(false);
  });

  it('asks about a checkout by its key, and answers null when there is nothing', async () => {
    request.mockResolvedValue(null);
    expect(await orders.lookupOrderByKey('a b/c')).toBeNull();
    expect(last()[0]).toBe('/api/v1/orders/by-key/a%20b%2Fc');

    request.mockResolvedValue({ order: { id: 'o' } });
    expect(await orders.lookupOrderByKey('k')).toEqual({ id: 'o' });
  });

  it('cancels an order with a reason', async () => {
    request.mockResolvedValue({ order: { id: 'o' } });
    await orders.cancelOrder('o', 'changed my mind');
    expect(last()[0]).toBe('/api/v1/orders/o/cancel');
    expect(last()[1]).toMatchObject({ method: 'POST', body: { reason: 'changed my mind' } });
  });
});

describe('the buyer\'s account calls', () => {
  it('pages the orders and reads one by an escaped id', async () => {
    await account.loadOrders({ page: 2, limit: 5 });
    expect(last()[0]).toBe('/api/v1/orders?page=2&limit=5');
    await account.loadOrders();
    expect(last()[0]).toBe('/api/v1/orders?page=1&limit=20');

    request.mockResolvedValue({ order: { id: 'o' } });
    await account.loadOrder('a/b');
    expect(last()[0]).toBe('/api/v1/orders/a%2Fb');
  });

  it('writes and edits a review', async () => {
    request.mockResolvedValue({ review: { id: 'r' } });

    expect(await account.createReview({ orderId: 'o', rating: 5 })).toEqual({ id: 'r' });
    expect(last()).toEqual(['/api/v1/reviews', { method: 'POST', body: { orderId: 'o', rating: 5 } }]);

    await account.updateReview('r', { rating: 4 });
    expect(last()).toEqual(['/api/v1/reviews/r', { method: 'PATCH', body: { rating: 4 } }]);
  });

  it('reads the inbox, the unread number, and marks one or all read', async () => {
    await account.loadNotifications({ unread: true, limit: 5 });
    expect(last()[0]).toBe('/api/v1/notifications?limit=5&unread=true');
    await account.loadNotifications();
    expect(last()[0]).toBe('/api/v1/notifications?limit=20');

    request.mockResolvedValue({ unread: 4 });
    expect(await account.loadUnreadCount()).toBe(4);
    expect(last()[0]).toBe('/api/v1/notifications/unread-count');

    await account.markNotificationRead('n1');
    expect(last()).toEqual(['/api/v1/notifications/n1/read', { method: 'POST' }]);
    await account.markAllNotificationsRead();
    expect(last()).toEqual(['/api/v1/notifications/read-all', { method: 'POST' }]);
  });

  it('links and unlinks Google on the signed-in account', async () => {
    request.mockResolvedValue({ user: { id: 'u' } });
    await account.linkGoogle('tok');
    expect(last()).toEqual(['/api/v1/auth/google/link', { method: 'POST', body: { idToken: 'tok' } }]);
    await account.unlinkGoogle();
    expect(last()).toEqual(['/api/v1/auth/google/link', { method: 'DELETE' }]);
  });

  it('sends feedback to the site', async () => {
    await feedback.sendFeedback({ message: 'hello there friend' });
    expect(last()).toEqual(['/api/v1/feedback', { method: 'POST', body: { message: 'hello there friend' } }]);
  });
});

describe('the wishlist calls', () => {
  it('adds and removes a product and answers with the new count', async () => {
    request.mockResolvedValue({ count: 3 });
    expect(await catalog.addToWishlist('p1')).toBe(3);
    expect(last()).toEqual(['/api/v1/wishlist/p1', { method: 'POST' }]);

    expect(await catalog.removeFromWishlist('p1')).toBe(3);
    expect(last()).toEqual(['/api/v1/wishlist/p1', { method: 'DELETE' }]);

    request.mockResolvedValue({});
    expect(await catalog.addToWishlist('p1')).toBe(0);
  });
});

describe('search suggestions', () => {
  it('asks without a token, escapes the text, and maps rows to the client shape', async () => {
    request.mockResolvedValue({
      suggestions: [
        { type: 'product', slug: 'phone', id: '1', label: { ar: 'موبايل', en: 'Phone' } },
        { type: 'store', slug: 's', label: 'متجر' },
        { type: 'product', slug: '', label: 'no slug' },
        { type: 'category', slug: 'c', label: '' },
        null,
      ],
    });

    const { items, ready } = await search.fetchSuggestions('موبايل 5');

    expect(last()[0]).toBe(search.SUGGESTIONS_ENDPOINT + encodeURIComponent('موبايل 5'));
    expect(last()[1].auth).toBe(false);
    expect(ready).toBe(true);
    expect(items.map((i) => i.id)).toEqual(['product:1', 'store:s']);
    expect(items[0]).toMatchObject({ title: 'موبايل', type: 'product', slug: 'phone' });
  });

  it('answers an empty list, still ready, when the server sends none', async () => {
    request.mockResolvedValue(null);
    expect(await search.fetchSuggestions('x')).toEqual({ items: [], ready: true });
  });
});
