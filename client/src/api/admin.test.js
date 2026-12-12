import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ request: vi.fn(), requestPage: vi.fn() }));

const { request, requestPage } = await import('../lib/api');
const admin = await import('./admin');

const answer = (payload) => request.mockResolvedValueOnce(payload);
/** The same body, as the paged read hands it back: data plus the paging meta. */
const answerPage = (payload) =>
  requestPage.mockResolvedValueOnce({
    data: payload,
    meta: { page: 1, limit: 50, total: 1, pages: 1 },
  });

beforeEach(() => vi.resetAllMocks());

describe('the admin API', () => {
  it('reads and writes promo cards on the routes the server exposes', async () => {
    answer({ promos: [1] });
    expect(await admin.listPromos()).toEqual([1]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos');

    answer({ promo: { id: 'p1' } });
    expect(await admin.createPromo({ title: 'x' })).toEqual({ id: 'p1' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos', {
      method: 'POST',
      body: { title: 'x' },
    });

    answer({ promo: { id: 'p1' } });
    await admin.updatePromo('p1', { title: 'y' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos/p1', {
      method: 'PATCH',
      body: { title: 'y' },
    });

    answer({ promo: { id: 'p1', isActive: false } });
    await admin.setPromoActive('p1', false);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos/p1/active', {
      method: 'POST',
      body: { isActive: false },
    });

    answer({ promos: [] });
    await admin.reorderPromos(['b', 'a']);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos/reorder', {
      method: 'POST',
      body: { ids: ['b', 'a'] },
    });

    answer({ upload: { url: 'u' } });
    expect(await admin.promoImageSignature()).toEqual({ url: 'u' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/promos/images/signature', {
      method: 'POST',
    });
  });

  it('reads and writes discount codes, with the page size the desk uses', async () => {
    answer({ coupons: [] });
    await admin.listCoupons();
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/coupons?limit=100');

    answer({ coupon: { id: 'c1' } });
    await admin.createCoupon({ code: 'X' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/coupons', {
      method: 'POST',
      body: { code: 'X' },
    });

    answer({ coupon: { id: 'c1' } });
    await admin.updateCoupon('c1', { code: 'Y' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/coupons/c1', {
      method: 'PATCH',
      body: { code: 'Y' },
    });

    answer({ coupon: { id: 'c1', active: true } });
    await admin.setCouponActive('c1', true);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/coupons/c1/active', {
      method: 'POST',
      body: { active: true },
    });
  });

  it('carries the account decisions', async () => {
    answer({ users: [] });
    await admin.listUsers('&q=x');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/users?limit=100&q=x');

    answer({ user: { id: 'u1' } });
    await admin.suspendUser('u1', 'spam');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/suspend', {
      method: 'POST',
      body: { reason: 'spam' },
    });

    answer({ user: { id: 'u1' } });
    await admin.reactivateUser('u1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/reactivate', {
      method: 'POST',
    });

    answer({ user: { id: 'u1' } });
    await admin.changeUserRole('u1', 'seller');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/users/u1/role', {
      method: 'POST',
      body: { role: 'seller' },
    });

    answer({ user: { id: 'u1' } });
    await admin.deleteUser('u1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/users/u1', { method: 'DELETE' });
  });

  it('carries the shelves and the window', async () => {
    answer({ blocks: [] });
    await admin.listBlocks();
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks');

    answer({ block: { id: 'b1' } });
    await admin.createBlock({ name: 'x' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks', {
      method: 'POST',
      body: { name: 'x' },
    });

    answer({ block: { id: 'b1' } });
    await admin.updateBlock('b1', { name: 'y' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks/b1', {
      method: 'PATCH',
      body: { name: 'y' },
    });

    answer({ block: { id: 'b1' } });
    await admin.setBlockActive('b1', false);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks/b1/active', {
      method: 'POST',
      body: { isActive: false },
    });

    answer({ blocks: [] });
    await admin.reorderBlocks(['2', '1']);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks/reorder', {
      method: 'POST',
      body: { ids: ['2', '1'] },
    });

    answer({ resolution: { items: [] } });
    expect(await admin.previewBlock({ rule: 'x' })).toEqual({ items: [] });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/blocks/preview', {
      method: 'POST',
      body: { rule: 'x' },
    });

    answer({ window: { on: true } });
    await admin.saveBrandWindow({ on: true });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/merch/window', {
      method: 'PATCH',
      body: { on: true },
    });

    answer({ window: { on: true } });
    expect(await admin.loadBrandWindow()).toEqual({ on: true });
  });

  it('reads the category tree and the product names without a session', async () => {
    answer([{ id: 'c1' }]);
    expect(await admin.loadCategoryTree()).toEqual([{ id: 'c1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/categories', { auth: false });

    answer({ products: [{ id: 'p1' }] });
    expect(await admin.loadAdminProducts()).toEqual([{ id: 'p1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/products?limit=50');

    answer(null);
    expect(await admin.loadCategoryTree()).toEqual([]);

    answer({});
    expect(await admin.loadAdminProducts()).toEqual([]);
  });

  it('reads and writes the site settings as one row', async () => {
    answer({ settings: { nav: [] } });
    expect(await admin.getSiteSettings()).toEqual({ nav: [] });

    answer({ settings: { nav: [] } });
    await admin.saveSiteSettings({ nav: [] });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/settings', {
      method: 'PUT',
      body: { nav: [] },
    });
  });

  it('builds the order query from what the desk filled, and drops the blanks', async () => {
    answerPage({ orders: [] });
    await admin.listAdminOrders({ status: 'shipped', store: '', limit: 50 });
    expect(requestPage).toHaveBeenLastCalledWith('/api/v1/admin/orders?status=shipped&limit=50');

    answerPage({ orders: [] });
    await admin.listAdminOrders({});
    expect(requestPage).toHaveBeenLastCalledWith('/api/v1/admin/orders');

    answer({ order: { id: 'so1' } });
    expect(await admin.loadAdminOrder('so1')).toEqual({ id: 'so1' });

    answer({ stores: [] });
    await admin.listAdminStores();
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/stores?limit=100');
  });

  it('carries the message and review desk', async () => {
    answer({ messages: [{ id: 'm1' }] });
    expect(await admin.listAdminMessages({ limit: 50, type: 'suggestion' })).toEqual([
      { id: 'm1' },
    ]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/messages?limit=50&type=suggestion');

    answer({});
    expect(await admin.listAdminMessages()).toEqual([]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/messages');

    answer({ message: { id: 'm1', status: 'read' } });
    await admin.updateAdminMessage('m1', { status: 'read' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/messages/m1', {
      method: 'PATCH',
      body: { status: 'read' },
    });

    answer({ reviews: [{ id: 'r1' }] });
    expect(await admin.listAdminReviews({ limit: 50 })).toEqual([{ id: 'r1' }]);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/reviews?limit=50');

    answer({ review: { id: 'r1', status: 'hidden' } });
    await admin.updateAdminReview('r1', { status: 'hidden', reason: 'x' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/reviews/r1', {
      method: 'PATCH',
      body: { status: 'hidden', reason: 'x' },
    });
  });

  it('carries the shop applications and the three decisions', async () => {
    answerPage({ applications: [] });
    await admin.listApplications('&status=pending');
    expect(requestPage).toHaveBeenLastCalledWith(
      '/api/v1/admin/seller-applications?limit=50&status=pending',
    );

    answer({ application: { id: 'a1' } });
    await admin.approveApplication('a1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/seller-applications/a1/approve', {
      method: 'POST',
    });

    answer({ application: { id: 'a1' } });
    await admin.rejectApplication('a1', 'ناقص');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/seller-applications/a1/reject', {
      method: 'POST',
      body: { reason: 'ناقص' },
    });

    answer({ application: { id: 'a1' } });
    await admin.requestApplicationInfo('a1', 'صورة');
    expect(request).toHaveBeenLastCalledWith(
      '/api/v1/admin/seller-applications/a1/request-information',
      { method: 'POST', body: { message: 'صورة' } },
    );
  });

  it('carries the returns desk', async () => {
    answerPage({ returns: [] });
    await admin.listAdminReturns('&status=escalated');
    expect(requestPage).toHaveBeenLastCalledWith('/api/v1/admin/returns?limit=50&status=escalated');

    answer({ return: { id: 'r1' } });
    await admin.decideReturnAsAdmin('r1', 'approve', 'ok');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/returns/r1/decision', {
      method: 'POST',
      body: { decision: 'approve', note: 'ok' },
    });

    answer({ return: { id: 'r1' } });
    await admin.verifyReturnRefund('r1', true, undefined);
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/returns/r1/refund/verify', {
      method: 'POST',
      body: { approved: true, note: undefined },
    });
  });

  it('carries the catalogue decisions', async () => {
    answerPage({ products: [] });
    await admin.listAdminProducts('&status=hidden');
    expect(requestPage).toHaveBeenLastCalledWith('/api/v1/admin/products?limit=50&status=hidden');

    answer({ product: { id: 'p1' } });
    await admin.hideProduct('p1', 'مخالف');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/products/p1/hide', {
      method: 'POST',
      body: { reason: 'مخالف' },
    });

    answer({ product: { id: 'p1' } });
    await admin.restoreProduct('p1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/products/p1/restore', {
      method: 'POST',
    });
  });
});
