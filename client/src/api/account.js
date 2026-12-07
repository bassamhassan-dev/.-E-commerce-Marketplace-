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

export const markNotificationRead = (notificationId) =>
  request(`/api/v1/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' });

export const markAllNotificationsRead = () =>
  request('/api/v1/notifications/read-all', { method: 'POST' });
