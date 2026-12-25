import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  back,
  currentUrl,
  matchRoute,
  messagesPath,
  navigate,
  orderPath,
  productPath,
  pushQuery,
  readQuery,
  writeQuery,
} from './router';

describe('matchRoute', () => {
  it.each([
    ['/', 'home', {}],
    ['', 'home', {}],
    ['/signin', 'signin', {}],
    ['/product/puma-sneaker', 'product', { slug: 'puma-sneaker' }],
    ['/product/puma-sneaker/', 'product', { slug: 'puma-sneaker' }],
    ['/checkout', 'checkout', {}],
    ['/orders', 'orders', {}],
    ['/orders/abc123', 'order', { id: 'abc123' }],
    ['/returns', 'returns', {}],
    ['/returns/abc123', 'return', { id: 'abc123' }],
    ['/account', 'account', {}],
    ['/wishlist', 'wishlist', {}],
    ['/messages', 'messages', {}],
    ['/messages/c1', 'conversation', { id: 'c1' }],
    ['/seller', 'seller-dashboard', {}],
    ['/seller/dashboard', 'seller-dashboard', {}],
    ['/seller/orders', 'seller-orders', {}],
    ['/seller/orders/o9', 'seller-order', { id: 'o9' }],
    ['/seller/products', 'seller-products', {}],
    ['/seller/products/new', 'seller-product-new', {}],
    ['/seller/products/p1', 'seller-product', { id: 'p1' }],
    ['/seller/import', 'seller-import', {}],
    ['/seller/returns', 'seller-returns', {}],
    ['/seller/settings', 'seller-settings', {}],
    ['/admin', 'admin-dashboard', {}],
    ['/admin/orders', 'admin-orders', {}],
    ['/admin/orders/o1', 'admin-order', { id: 'o1' }],
    ['/admin/products/p1', 'admin-product', { id: 'p1' }],
    ['/admin/returns/r1', 'admin-return', { id: 'r1' }],
    ['/admin/applications', 'admin-applications', {}],
    ['/admin/applications/a1', 'admin-application', { id: 'a1' }],
    ['/admin/messages', 'admin-messages', {}],
    ['/admin/users', 'admin-users', {}],
    ['/admin/coupons', 'admin-coupons', {}],
    ['/admin/settings', 'admin-settings', {}],
    ['/admin/promos', 'admin-promos', {}],
    ['/admin/promos/new', 'admin-promos', { create: true }],
    ['/admin/promos/p7', 'admin-promos', { id: 'p7' }],
    ['/admin/merch/blocks/b2', 'admin-blocks', { id: 'b2' }],
    ['/admin/merch/window', 'admin-window', {}],
  ])('%s is %s', (path, name, params) => {
    expect(matchRoute(path)).toEqual({ name, ...params });
  });

  it('ignores the query string and decodes ids', () => {
    expect(matchRoute('/orders/a%20b?x=1')).toEqual({ name: 'order', id: 'a b' });
  });

  it("does not let one screen's path fall into another's", () => {
    expect(matchRoute('/admin/orders/o1/extra').name).toBe('unknown');
    expect(matchRoute('/admin-users').name).toBe('unknown');
    expect(matchRoute('/seller/products/new/x').name).toBe('unknown');
    expect(matchRoute('/nothing-here').name).toBe('unknown');
  });
});

describe('path builders', () => {
  it('encode what they are given', () => {
    expect(orderPath('a b/c')).toBe('/orders/a%20b%2Fc');
    expect(productPath('نعل')).toBe('/product/' + encodeURIComponent('نعل'));
    expect(messagesPath('c1')).toBe('/messages/c1');
    expect(messagesPath()).toBe('/messages');
  });
});

describe('the address bar', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    window.history.replaceState({}, '', '/');
  });

  it('writeQuery rewrites the address without a new history entry, dropping empty, "all" and page 1', () => {
    const before = window.history.length;

    writeQuery({ q: 'shoes', cat: 'all', sort: '', page: 1, brand: 'puma' });

    expect(currentUrl()).toBe('/?q=shoes&brand=puma');
    expect(window.history.length).toBe(before);
    expect(readQuery().get('q')).toBe('shoes');
  });

  it('keeps page 2 and above, because that is the point of paging in the address', () => {
    writeQuery({ page: 3 });

    expect(currentUrl()).toBe('/?page=3');
  });

  it('pushQuery adds an entry the back button undoes, and tells the grid', () => {
    const heard = vi.fn();
    window.addEventListener('dokkan:search', heard);
    const before = window.history.length;

    pushQuery({ page: 2 });

    expect(window.history.length).toBe(before + 1);
    expect(currentUrl()).toBe('/?page=2');
    expect(heard).toHaveBeenCalled();
    window.removeEventListener('dokkan:search', heard);
  });

  it('navigate moves the address, and replace does not add an entry', () => {
    navigate('/orders');
    expect(window.location.pathname).toBe('/orders');

    const before = window.history.length;
    navigate('/wishlist', { replace: true });
    expect(window.location.pathname).toBe('/wishlist');
    expect(window.history.length).toBe(before);
  });

  it('back goes to the fallback when there is nowhere to go back to', () => {
    window.history.replaceState({}, '', '/orders');

    back('/orders');

    expect(window.location.pathname).toBe('/orders');
  });
});
