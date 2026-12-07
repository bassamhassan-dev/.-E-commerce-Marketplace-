import { request } from '../lib/api';

/**
 * The shop's own reads and writes, in one place.
 *
 * The seller's orders and products are the same resources the storefront and
 * the admin read, seen through the shop's own door: every call here is scoped
 * to the store the token belongs to, and the server refuses anything else.
 */
function withQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }

  const text = search.toString();
  return text ? `?${text}` : '';
}

export const loadSellerOrders = (params = {}) =>
  request(`/api/v1/seller/orders${withQuery({ limit: 50, ...params })}`);

export const loadSellerOrder = (id) =>
  request(`/api/v1/seller/orders/${id}`).then((data) => data.order);

export const transitionSellerOrder = (id, body) =>
  request(`/api/v1/seller/orders/${id}/transitions`, { method: 'POST', body }).then(
    (data) => data.order,
  );

export const loadSellerStore = () => request('/api/v1/seller/store').then((data) => data.store);

export const loadSellerProducts = (params = {}) =>
  request(`/api/v1/seller/products${withQuery({ limit: 50, ...params })}`);

export const publishSellerProduct = (id) =>
  request(`/api/v1/seller/products/${id}/publish`, { method: 'POST' }).then((data) => data.product);

export const unpublishSellerProduct = (id) =>
  request(`/api/v1/seller/products/${id}/unpublish`, { method: 'POST' }).then(
    (data) => data.product,
  );

export const setSellerStock = (id, variantId, quantity) =>
  request(`/api/v1/seller/products/${id}/variants/${variantId}/stock`, {
    method: 'POST',
    body: { quantity },
  }).then((data) => data.product);
