import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ API_BASE: 'http://api', request: vi.fn() }));

const { request } = await import('../lib/api');
const orders = await import('./orders');

beforeEach(() => {
  vi.resetAllMocks();
  request.mockResolvedValue({});
});

describe("the buyer's own paths", () => {
  it('reads and changes the cart, keeping the cart the server returned', async () => {
    request.mockResolvedValue({ cart: { items: [] } });

    expect(await orders.loadCart()).toEqual({ items: [] });

    await orders.addToCart({ productId: 'p1', variantId: 'v1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/cart/items', {
      method: 'POST',
      body: { productId: 'p1', variantId: 'v1', quantity: 1 },
    });

    await orders.updateCartLine('i1', 3);
    expect(request).toHaveBeenLastCalledWith('/api/v1/cart/items/i1', {
      method: 'PATCH',
      body: { quantity: 3 },
    });

    await orders.removeCartLine('i1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/cart/items/i1', { method: 'DELETE' });

    await orders.clearCart();
    expect(request).toHaveBeenLastCalledWith('/api/v1/cart', { method: 'DELETE' });
  });

  it('reads the addresses and adds one', async () => {
    request.mockResolvedValue({ addresses: [] });
    expect(await orders.loadAddresses()).toEqual([]);

    request.mockResolvedValue({ address: { id: 'a1' } });
    expect(await orders.createAddress({ city: 'x' })).toEqual({ id: 'a1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/addresses', {
      method: 'POST',
      body: { city: 'x' },
    });
  });

  it('reads the governorates without a token', async () => {
    request.mockResolvedValue({ governorates: [{ code: 'ALX' }] });

    expect(await orders.loadGovernorates()).toEqual([{ code: 'ALX' }]);
    expect(request).toHaveBeenCalledWith('/api/v1/governorates', { auth: false });
  });

  it('prices the cart, and only sends a coupon when one was typed', async () => {
    request.mockResolvedValue({ quote: { total: 100 } });

    expect(await orders.quoteCart('ALX')).toEqual({ total: 100 });
    expect(request).toHaveBeenLastCalledWith('/api/v1/orders/quote', {
      method: 'POST',
      body: { governorate: 'ALX' },
      timeout: 15000,
    });

    await orders.quoteCart('ALX', 'SAVE10');
    expect(request).toHaveBeenLastCalledWith('/api/v1/orders/quote', {
      method: 'POST',
      body: { governorate: 'ALX', couponCode: 'SAVE10' },
      timeout: 15000,
    });
  });

  it('checks a coupon without spending it', async () => {
    request.mockResolvedValue({ coupon: { code: 'SAVE10', amount: 500 } });

    expect(await orders.quoteCoupon('SAVE10')).toEqual({ code: 'SAVE10', amount: 500 });
    expect(request).toHaveBeenCalledWith('/api/v1/coupons/quote', {
      method: 'POST',
      body: { code: 'SAVE10' },
    });
  });

  it('places an order with its own key, and leaves out the address it was not given', async () => {
    request.mockResolvedValue({ order: { id: 'o1' } });

    expect(
      await orders.placeOrder({ addressId: 'a1', contactPhone: '0100', note: 'x', idempotencyKey: 'k1' }),
    ).toEqual({ id: 'o1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': 'k1' },
      body: { contactPhone: '0100', note: 'x', addressId: 'a1' },
      timeout: 20000,
    });

    await orders.placeOrder({ address: { city: 'x' }, idempotencyKey: 'k2' });
    const sent = request.mock.calls.at(-1)[1];
    expect(sent.body).toEqual({ contactPhone: undefined, note: undefined, address: { city: 'x' } });
    expect('addressId' in sent.body).toBe(false);
  });

  it('sends the coupon it was given', async () => {
    request.mockResolvedValue({ order: { id: 'o1' } });
    await orders.placeOrder({ addressId: 'a1', couponCode: 'SAVE10', idempotencyKey: 'k1' });

    expect(request.mock.calls.at(-1)[1].body.couponCode).toBe('SAVE10');
  });

  it('asks whether a checkout landed, and reads an empty answer as no order', async () => {
    request.mockResolvedValueOnce({ order: { id: 'o1' } });
    expect(await orders.lookupOrderByKey('k 1/2')).toEqual({ id: 'o1' });
    expect(request).toHaveBeenCalledWith('/api/v1/orders/by-key/k%201%2F2');

    request.mockResolvedValueOnce(null);
    expect(await orders.lookupOrderByKey('k1')).toBeNull();
  });

  it('cancels with a reason', async () => {
    request.mockResolvedValue({ order: { id: 'o1', status: 'canceled' } });

    expect(await orders.cancelOrder('o1', 'changed my mind')).toEqual({
      id: 'o1',
      status: 'canceled',
    });
    expect(request).toHaveBeenCalledWith('/api/v1/orders/o1/cancel', {
      method: 'POST',
      body: { reason: 'changed my mind' },
      timeout: 15000,
    });
  });
});
