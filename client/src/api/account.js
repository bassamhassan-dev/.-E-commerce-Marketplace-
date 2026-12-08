import { request } from '../lib/api';

/**
 * The signed-in customer's own surface: their orders, their review of an order,
 * and their inbox. Every call here needs a session; a 401 means the screen has
 * to ask for a sign-in rather than pretend the list is empty.
 */
export const loadOrders = ({ page = 1, limit = 20 } = {}) =>
  request(`/api/v1/orders?page=${page}&limit=${limit}`);

export const loadOrder = (orderId) =>
  request(`/api/v1/orders/${encodeURIComponent(orderId)}`).then((data) => data.order);

export const createReview = (body) =>
  request('/api/v1/reviews', { method: 'POST', body }).then((data) => data.review);

export const updateReview = (reviewId, body) =>
  request(`/api/v1/reviews/${encodeURIComponent(reviewId)}`, { method: 'PATCH', body }).then(
    (data) => data.review,
  );

export const loadNotifications = ({ unread = false, limit = 20 } = {}) =>
  request(`/api/v1/notifications?limit=${limit}${unread ? '&unread=true' : ''}`);

export const loadUnreadCount = () =>
  request('/api/v1/notifications/unread-count').then((data) => data.unread);

/**
 * Every counter a signed-in screen shows, in one request, shaped by the
 * caller's role: the bell's number, the messages, and for a shop or the desk
 * the counters on the rail. One read, so a rail and a bell cannot disagree.
 */
export const loadBadges = () => request('/api/v1/notifications/badges').then((data) => data.badges);

export const markNotificationRead = (notificationId) =>
  request(`/api/v1/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' });

export const markAllNotificationsRead = () =>
  request('/api/v1/notifications/read-all', { method: 'POST' });

/**
 * Google, bound to the account that is signed in right now.
 *
 * The server reads the account from the session, never from the body, so there
 * is nothing here but the token Google handed the page.
 */
export const linkGoogle = (idToken) =>
  request('/api/v1/auth/google/link', { method: 'POST', body: { idToken } }).then(
    (data) => data.user,
  );

export const unlinkGoogle = () =>
  request('/api/v1/auth/google/link', { method: 'DELETE' }).then((data) => data.user);
