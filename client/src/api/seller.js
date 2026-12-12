import { request, requestPage } from '../lib/api';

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

/* The count on the orders screen is the shop's orders, not the page of them,
   so the paging numbers come back with the rows. */
export const loadSellerOrders = (params = {}) =>
  requestPage(`/api/v1/seller/orders${withQuery({ limit: 50, ...params })}`).then(
    ({ data, meta }) => ({ ...data, meta }),
  );

export const loadSellerOrder = (id) =>
  request(`/api/v1/seller/orders/${id}`).then((data) => data.order);

export const transitionSellerOrder = (id, body) =>
  request(`/api/v1/seller/orders/${id}/transitions`, { method: 'POST', body }).then(
    (data) => data.order,
  );

export const loadSellerStore = () => request('/api/v1/seller/store').then((data) => data.store);

/* The same for the catalogue: "50 من 80" is the honest line, and a seller who
   cannot reach product 51 at least learns that it exists. */
export const loadSellerProducts = (params = {}) =>
  requestPage(`/api/v1/seller/products${withQuery({ limit: 50, ...params })}`).then(
    ({ data, meta }) => ({
      items: Array.isArray(data) ? data : (data?.items ?? []),
      meta,
    }),
  );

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

export const loadSellerProduct = (id) =>
  request(`/api/v1/seller/products/${id}`).then((data) => data.product);

export const createSellerProduct = (body) =>
  request('/api/v1/seller/products', { method: 'POST', body }).then((data) => data.product);

export const updateSellerProduct = (id, body) =>
  request(`/api/v1/seller/products/${id}`, { method: 'PATCH', body }).then((data) => data.product);

export const addSellerVariant = (id, body) =>
  request(`/api/v1/seller/products/${id}/variants`, { method: 'POST', body }).then(
    (data) => data.product,
  );

export const updateSellerVariant = (id, variantId, body) =>
  request(`/api/v1/seller/products/${id}/variants/${variantId}`, { method: 'PATCH', body }).then(
    (data) => data.product,
  );

export const removeSellerVariant = (id, variantId) =>
  request(`/api/v1/seller/products/${id}/variants/${variantId}`, { method: 'DELETE' }).then(
    (data) => data.product,
  );

/** The browser uploads the bytes to Cloudinary; the API only signs the upload. */
export const requestImageUpload = (id) =>
  request(`/api/v1/seller/products/${id}/images/signature`, { method: 'POST' }).then(
    (data) => data.upload,
  );

export const attachSellerImage = (id, body) =>
  request(`/api/v1/seller/products/${id}/images`, { method: 'POST', body }).then(
    (data) => data.product,
  );

export const removeSellerImage = (id, publicId) =>
  request(`/api/v1/seller/products/${id}/images${withQuery({ publicId })}`, {
    method: 'DELETE',
  }).then((data) => data.product);

/**
 * The writing service. The server builds the prompt and calls the provider, so
 * no key and no provider URL ever reaches this bundle.
 */
export const writeProductDescription = (body) =>
  request('/api/v1/ai/products/description', { method: 'POST', body }).then(
    (data) => data.description,
  );

export const loadCategories = () =>
  request('/api/v1/categories', { auth: false }).then((data) =>
    Array.isArray(data) ? data : (data?.tree ?? data?.categories ?? []),
  );

/** The shop's own record: the store and the application that created it. */
/* المرتجعات: the seller decides, and records the money when it goes back. */
export const loadSellerReturns = (params = {}) =>
  request(`/api/v1/seller/returns${withQuery({ limit: 50, ...params })}`).then(
    (data) => data.returns ?? [],
  );

export const decideSellerReturn = (id, body) =>
  request(`/api/v1/seller/returns/${id}/decision`, { method: 'POST', body }).then(
    (data) => data.return,
  );

export const recordSellerRefund = (id, body) =>
  request(`/api/v1/seller/returns/${id}/refund`, { method: 'POST', body }).then(
    (data) => data.return,
  );

export const loadSellerApplication = () => request('/api/v1/seller/application');

export const updateSellerApplication = (body) =>
  request('/api/v1/seller/application', { method: 'PATCH', body });

/* Where the money goes, on its own route: the application stops being editable
   once it is approved, and this field has to stay in the seller's hands. */
export const updateSellerPayout = (body) =>
  request('/api/v1/seller/payout', { method: 'PATCH', body }).then((data) => data.application);

export const updateSellerStore = (body) =>
  request('/api/v1/seller/store', { method: 'PATCH', body }).then((data) => data.store);

export const updateSellerShipping = (body) =>
  request('/api/v1/seller/store/shipping', { method: 'PATCH', body }).then((data) => data.store);

export const updateSellerShippingCompanies = (companies) =>
  request('/api/v1/seller/store/shipping-companies', {
    method: 'PUT',
    body: { companies },
  }).then((data) => data.store);
