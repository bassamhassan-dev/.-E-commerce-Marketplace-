import { request, requestPage } from '../lib/api';

/**
 * The admin's side of the API, one function per route.
 *
 * Every call here is behind requireRole(ADMIN) on the server; a 403 from any of
 * them means the session is not an admin's, and the screen says so instead of
 * pretending the list is empty.
 */
export const listPromos = () => request('/api/v1/admin/promos').then((data) => data.promos);

export const createPromo = (body) =>
  request('/api/v1/admin/promos', { method: 'POST', body }).then((data) => data.promo);

export const updatePromo = (id, body) =>
  request(`/api/v1/admin/promos/${id}`, { method: 'PATCH', body }).then((data) => data.promo);

export const setPromoActive = (id, isActive) =>
  request(`/api/v1/admin/promos/${id}/active`, { method: 'POST', body: { isActive } }).then(
    (data) => data.promo,
  );

export const reorderPromos = (ids) =>
  request('/api/v1/admin/promos/reorder', { method: 'POST', body: { ids } }).then(
    (data) => data.promos,
  );

/** A signed direct upload for a card photo: the bytes never touch our server. */
export const promoImageSignature = () =>
  request('/api/v1/admin/promos/images/signature', { method: 'POST' }).then((data) => data.upload);

/** The discount codes the shop hands out. */
export const listCoupons = () =>
  request('/api/v1/admin/coupons?limit=100').then((data) => data.coupons);

export const createCoupon = (body) =>
  request('/api/v1/admin/coupons', { method: 'POST', body }).then((data) => data.coupon);

export const updateCoupon = (id, body) =>
  request(`/api/v1/admin/coupons/${id}`, { method: 'PATCH', body }).then((data) => data.coupon);

export const setCouponActive = (id, active) =>
  request(`/api/v1/admin/coupons/${id}/active`, { method: 'POST', body: { active } }).then(
    (data) => data.coupon,
  );

/** The accounts list and the admin's four decisions about one account. */
export const listUsers = (query = '') =>
  request(`/api/v1/admin/users?limit=100${query}`).then((data) => data.users);

export const suspendUser = (id, reason) =>
  request(`/api/v1/admin/users/${id}/suspend`, { method: 'POST', body: { reason } }).then(
    (data) => data.user,
  );

export const reactivateUser = (id) =>
  request(`/api/v1/admin/users/${id}/reactivate`, { method: 'POST' }).then((data) => data.user);

export const changeUserRole = (id, role) =>
  request(`/api/v1/admin/users/${id}/role`, { method: 'POST', body: { role } }).then(
    (data) => data.user,
  );

export const deleteUser = (id) =>
  request(`/api/v1/admin/users/${id}`, { method: 'DELETE' }).then((data) => data.user);

export const listBlocks = () => request('/api/v1/admin/merch/blocks').then((data) => data.blocks);

export const createBlock = (body) =>
  request('/api/v1/admin/merch/blocks', { method: 'POST', body }).then((data) => data.block);

export const updateBlock = (id, body) =>
  request(`/api/v1/admin/merch/blocks/${id}`, { method: 'PATCH', body }).then((data) => data.block);

export const setBlockActive = (id, isActive) =>
  request(`/api/v1/admin/merch/blocks/${id}/active`, { method: 'POST', body: { isActive } }).then(
    (data) => data.block,
  );

export const reorderBlocks = (ids) =>
  request('/api/v1/admin/merch/blocks/reorder', { method: 'POST', body: { ids } }).then(
    (data) => data.blocks,
  );

/** The same answer the list gives, asked for a shelf that is not saved yet. */
export const previewBlock = (body) =>
  request('/api/v1/admin/merch/blocks/preview', { method: 'POST', body }).then(
    (data) => data.resolution,
  );

/** The category tree, for the shelf rule's picker. Public, so no session needed. */
export const loadCategoryTree = () =>
  request('/api/v1/categories', { auth: false }).then((data) => data ?? []);

/** Admin product list, used only to put names beside the ids a shelf holds. */
export const loadAdminProducts = () =>
  request('/api/v1/admin/products?limit=50').then((data) => data.products ?? []);

/* الشباك is not a shelf: it has no order and no rule, only a switch and a line. */
export const loadBrandWindow = () =>
  request('/api/v1/admin/merch/window').then((data) => data.window);

export const saveBrandWindow = (body) =>
  request('/api/v1/admin/merch/window', { method: 'PATCH', body }).then((data) => data.window);

/** The site's own words: one row, read and written whole. */
export const getSiteSettings = () =>
  request('/api/v1/admin/settings').then((data) => data.settings);

export const saveSiteSettings = (blocks) =>
  request('/api/v1/admin/settings', { method: 'PUT', body: blocks }).then((data) => data.settings);

/* The order desk: one row per seller order, because that is the unit that moves. */
export const listAdminOrders = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const query = search.toString();

  return requestPage(`/api/v1/admin/orders${query ? `?${query}` : ''}`).then(({ data, meta }) => ({
    ...data,
    meta,
  }));
};

export const loadAdminOrder = (id) =>
  request(`/api/v1/admin/orders/${id}`).then((data) => data.order);

export const listAdminStores = () => request('/api/v1/admin/stores?limit=100');

/* What people write to the site, and what buyers say about what arrived. */
function withQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const listAdminMessages = (params = {}) =>
  request(`/api/v1/admin/messages${withQuery(params)}`).then((data) => data.messages ?? []);

export const updateAdminMessage = (id, body) =>
  request(`/api/v1/admin/messages/${id}`, { method: 'PATCH', body }).then((data) => data.message);

export const listAdminReviews = (params = {}) =>
  request(`/api/v1/admin/reviews${withQuery(params)}`).then((data) => data.reviews ?? []);

export const updateAdminReview = (id, body) =>
  request(`/api/v1/admin/reviews/${id}`, { method: 'PATCH', body }).then((data) => data.review);

/* The shop applications waiting for a decision, and the three decisions. */
export const listApplicationsPage = (query = '') =>
  requestPage(`/api/v1/admin/seller-applications?limit=50${query}`).then(({ data, meta }) => ({
    items: data ?? [],
    meta,
  }));

export const listApplications = (query = '') =>
  listApplicationsPage(query).then((page) => page.items);

export const approveApplication = (id) =>
  request(`/api/v1/admin/seller-applications/${id}/approve`, { method: 'POST' }).then(
    (data) => data.application,
  );

export const rejectApplication = (id, reason) =>
  request(`/api/v1/admin/seller-applications/${id}/reject`, {
    method: 'POST',
    body: { reason },
  }).then((data) => data.application);

export const requestApplicationInfo = (id, message) =>
  request(`/api/v1/admin/seller-applications/${id}/request-information`, {
    method: 'POST',
    body: { message },
  }).then((data) => data.application);

/* Returns the desk is the last word on: an appeal after the shop said no, and
   the refund the shop recorded, which an admin verifies before it is posted. */
export const listAdminReturnsPage = (query = '') =>
  requestPage(`/api/v1/admin/returns?limit=50${query}`).then(({ data, meta }) => ({
    items: data.returns ?? [],
    meta,
  }));

export const listAdminReturns = (query = '') =>
  listAdminReturnsPage(query).then((page) => page.items);

export const decideReturnAsAdmin = (id, decision, note) =>
  request(`/api/v1/admin/returns/${id}/decision`, {
    method: 'POST',
    body: { decision, note },
  }).then((data) => data.return);

export const verifyReturnRefund = (id, approved, note) =>
  request(`/api/v1/admin/returns/${id}/refund/verify`, {
    method: 'POST',
    body: { approved, note },
  }).then((data) => data.return);

/* The catalogue as the desk sees it: everything, with stock, hidden or not. */
export const listAdminProductsPage = (query = '') =>
  requestPage(`/api/v1/admin/products?limit=50${query}`).then(({ data, meta }) => ({
    // The catalogue read answers with the rows themselves, not a named list.
    items: Array.isArray(data) ? data : (data?.products ?? []),
    meta,
  }));

export const listAdminProducts = (query = '') =>
  listAdminProductsPage(query).then((page) => page.items);

export const hideProduct = (id, reason) =>
  request(`/api/v1/admin/products/${id}/hide`, { method: 'POST', body: { reason } }).then(
    (data) => data.product,
  );

export const restoreProduct = (id) =>
  request(`/api/v1/admin/products/${id}/restore`, { method: 'POST' }).then((data) => data.product);
