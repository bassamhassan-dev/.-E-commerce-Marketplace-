import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ API_BASE: 'http://api', request: vi.fn(), requestPage: vi.fn() }));

const { request, requestPage } = await import('../lib/api');
const seller = await import('./seller');

beforeEach(() => {
  vi.resetAllMocks();
  request.mockResolvedValue({});
  requestPage.mockResolvedValue({ data: {}, meta: {} });
});

describe("the shop's own calls", () => {
  it('asks for the first page of orders, with the count it came with', async () => {
    requestPage.mockResolvedValue({ data: { orders: [] }, meta: { total: 80 } });

    expect(await seller.loadSellerOrders()).toEqual({ orders: [], meta: { total: 80 } });
    expect(requestPage).toHaveBeenCalledWith('/api/v1/seller/orders?limit=50');

    await seller.loadSellerOrders({ status: 'pending', limit: 10 });
    expect(requestPage).toHaveBeenLastCalledWith('/api/v1/seller/orders?limit=10&status=pending');
  });

  it('leaves an empty filter out of the url instead of sending a blank', async () => {
    await seller.loadSellerOrders({ status: '', storeId: null, cursor: undefined });

    expect(requestPage).toHaveBeenCalledWith('/api/v1/seller/orders?limit=50');
  });

  it('unwraps the one order it asked for, and posts a transition', async () => {
    request.mockResolvedValueOnce({ order: { id: 'o1' } });
    expect(await seller.loadSellerOrder('o1')).toEqual({ id: 'o1' });

    request.mockResolvedValueOnce({ order: { id: 'o1', status: 'confirmed' } });
    expect(await seller.transitionSellerOrder('o1', { to: 'confirmed' })).toEqual({
      id: 'o1',
      status: 'confirmed',
    });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/orders/o1/transitions', {
      method: 'POST',
      body: { to: 'confirmed' },
    });
  });

  it('publishes, unpublishes and restocks through the product routes', async () => {
    request.mockResolvedValue({ product: { id: 'p1' } });

    await seller.publishSellerProduct('p1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/publish', {
      method: 'POST',
    });

    await seller.unpublishSellerProduct('p1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/unpublish', {
      method: 'POST',
    });

    await seller.setSellerStock('p1', 'v1', 7);
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/variants/v1/stock', {
      method: 'POST',
      body: { quantity: 7 },
    });
  });

  it('creates, edits and removes variants and images', async () => {
    request.mockResolvedValue({ product: { id: 'p1' } });

    await seller.addSellerVariant('p1', { sku: 'a' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/variants', {
      method: 'POST',
      body: { sku: 'a' },
    });

    await seller.updateSellerVariant('p1', 'v1', { price: 1 });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/variants/v1', {
      method: 'PATCH',
      body: { price: 1 },
    });

    await seller.removeSellerVariant('p1', 'v1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/variants/v1', {
      method: 'DELETE',
    });

    request.mockResolvedValueOnce({ upload: { signature: 's' } });
    expect(await seller.requestImageUpload('p1')).toEqual({ signature: 's' });

    await seller.attachSellerImage('p1', { url: 'x' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/images', {
      method: 'POST',
      body: { url: 'x' },
    });

    await seller.removeSellerImage('p1', 'pub/1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/products/p1/images?publicId=pub%2F1', {
      method: 'DELETE',
    });
  });

  it('asks the writing service for a description and keeps only the text', async () => {
    request.mockResolvedValue({ description: 'وصف' });

    expect(await seller.writeProductDescription({ name: 'x' })).toBe('وصف');
    expect(request).toHaveBeenCalledWith('/api/v1/ai/products/description', {
      method: 'POST',
      body: { name: 'x' },
    });
  });

  it('reads the category tree without a token, and copes with every shape the api returns', async () => {
    request.mockResolvedValueOnce([{ id: 'c1' }]);
    expect(await seller.loadCategories()).toEqual([{ id: 'c1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/categories', { auth: false });

    request.mockResolvedValueOnce({ tree: [{ id: 'c2' }] });
    expect(await seller.loadCategories()).toEqual([{ id: 'c2' }]);

    request.mockResolvedValueOnce({ categories: [{ id: 'c3' }] });
    expect(await seller.loadCategories()).toEqual([{ id: 'c3' }]);

    request.mockResolvedValueOnce({});
    expect(await seller.loadCategories()).toEqual([]);
  });

  it('reads the returns, and decides and refunds one', async () => {
    request.mockResolvedValueOnce({ returns: [{ id: 'r1' }] });
    expect(await seller.loadSellerReturns()).toEqual([{ id: 'r1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/returns?limit=50');

    request.mockResolvedValueOnce({});
    expect(await seller.loadSellerReturns()).toEqual([]);

    request.mockResolvedValueOnce({ return: { id: 'r1', status: 'approved' } });
    expect(await seller.decideSellerReturn('r1', { decision: 'approve' })).toEqual({
      id: 'r1',
      status: 'approved',
    });

    request.mockResolvedValueOnce({ return: { id: 'r1', refunded: true } });
    expect(await seller.recordSellerRefund('r1', { amount: 100 })).toEqual({
      id: 'r1',
      refunded: true,
    });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/returns/r1/refund', {
      method: 'POST',
      body: { amount: 100 },
    });
  });

  it('reads and updates the store, the application and the shipping rules', async () => {
    request.mockResolvedValue({ store: { id: 's1' } });

    expect(await seller.loadSellerStore()).toEqual({ id: 's1' });
    await seller.updateSellerStore({ name: 'x' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/store', {
      method: 'PATCH',
      body: { name: 'x' },
    });

    await seller.updateSellerShipping({ fee: 1 });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/store/shipping', {
      method: 'PATCH',
      body: { fee: 1 },
    });

    await seller.updateSellerShippingCompanies([{ id: 'c1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/store/shipping-companies', {
      method: 'PUT',
      body: { companies: [{ id: 'c1' }] },
    });

    await seller.loadSellerApplication();
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/application');

    await seller.updateSellerApplication({ step: 2 });
    expect(request).toHaveBeenLastCalledWith('/api/v1/seller/application', {
      method: 'PATCH',
      body: { step: 2 },
    });
  });
});
