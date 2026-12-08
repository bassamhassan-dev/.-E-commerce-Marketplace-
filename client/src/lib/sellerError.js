import { ApiError } from './api';

/**
 * The server's answer, said the way a shop owner can act on it.
 *
 * The API answers in codes; the words are the client's, the same split the
 * admin screens use. Nothing here falls back to the server's own sentence: an
 * English message from the API is a line the seller cannot read, and "something
 * went wrong" is worse than the specific reason the code carries.
 */
const MESSAGES = {
  // The order moved somewhere else between the read and the write: the screen
  // has to show the state that won, not the move that lost.
  INVALID_STATE_TRANSITION: 'bo.order.stateChanged',
  TRACKING_REQUIRED: 'bo.order.trackingRequired',
  SHIPPING_COMPANY_UNKNOWN: 'bo.order.courierUnknown',
  PAYMENT_AMOUNT_INVALID: 'bo.order.amountMismatch',
  NOT_FOUND: 'bo.order.notFound',
  FORBIDDEN: 'bo.order.notAllowed',
  TIMEOUT: 'bo.order.serverSlow',
  NETWORK: 'bo.order.serverUnreachable',
  RATE_LIMITED: 'bo.order.tooMany',
};

export function sellerMessage(error, t) {
  if (!(error instanceof ApiError)) return t('bo.order.moveFailed');
  if (MESSAGES[error.code]) return t(MESSAGES[error.code]);

  // A field the seller filled is the reason, and the server names it in its
  // details; when it does not, the screen's own line is the honest answer.
  const field = (error.details ?? []).find((detail) => detail.field)?.field;
  if (error.status === 422 && field) return t('bo.order.checkField');

  return t('bo.order.moveFailed');
}
