import { request } from '../lib/api';

/**
 * Feedback to the site itself. The same call for a visitor and for a signed-in
 * customer: when there is a token it goes with the request, and the server ties
 * the message to the account instead of to a typed address.
 */
export const sendFeedback = (body) =>
  request('/api/v1/feedback', { method: 'POST', body }).then((data) => data);
