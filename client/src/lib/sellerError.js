import { ApiError } from './api';

/**
 * The server's answer, said the way a shop owner can act on it.
 *
 * The API answers in codes; the words are the client's, the same split the
 * admin screens use. Nothing here falls back to the server's own sentence: an
 * English message from the API is a line a seller cannot read, and "something
 * went wrong" is worse than the specific reason the code carries.
 */
const MESSAGES = {
  // The order moved somewhere else between the read and the write: the screen
  // has to show the state that won, not the move that lost.
  INVALID_STATE_TRANSITION: 'bo.order.stateChanged',
  TRACKING_REQUIRED: 'bo.order.trackingRequired',
  SHIPPING_COMPANY_UNKNOWN: 'bo.order.courierUnknown',
  PAYMENT_AMOUNT_INVALID: 'bo.order.amountMismatch',
  NOT_FOUND: 'bo.err.notFound',
  FORBIDDEN: 'bo.order.notAllowed',
  NOT_RESOURCE_OWNER: 'bo.order.notAllowed',
  TIMEOUT: 'bo.order.serverSlow',
  NETWORK: 'bo.order.serverUnreachable',
  DATABASE_UNAVAILABLE: 'bo.err.serverBusy',
  INTERNAL_ERROR: 'bo.err.serverBusy',
  STOCK_CONFLICT: 'bo.err.stockConflict',
  SKU_TAKEN: 'bo.err.skuTaken',
  DUPLICATE_KEY: 'bo.err.duplicate',
  SELLER_NOT_APPROVED: 'bo.err.sellerNotApproved',
  STORE_NOT_ACTIVE: 'bo.err.storeNotActive',
  SELLER_APPLICATION_EXISTS: 'bo.err.applicationExists',
  RETURN_ALREADY_EXISTS: 'bo.err.returnExists',
  IMAGE_UPLOAD_UNAVAILABLE: 'bo.err.imageUploadOff',
  VALIDATION_ERROR: 'bo.err.checkFields',
  RATE_LIMITED: 'bo.order.tooMany',
  PASSWORD_MISMATCH: 'bo.set.payoutPasswordWrong',
};

/**
 * The line the screen shows for a failed read or write.
 *
 * `fallback` is the screen's own sentence, used when the code says nothing the
 * seller can act on: every seller screen passes the copy it already had, so a
 * plain failure still reads like the panel it happened in.
 */
export function sellerMessage(error, t, fallback = 'bo.err.generic') {
  if (!(error instanceof ApiError)) return t(fallback);
  if (MESSAGES[error.code]) return t(MESSAGES[error.code]);

  // A field the seller filled is the reason and the server names it in its
  // details; the detail text is English, so the screen says to check the fields
  // rather than repeating it.
  if (error.status === 422) return t('bo.err.checkFields');
  if (error.status === 403) return t('bo.order.notAllowed');
  if (error.status >= 500) return t('bo.err.serverBusy');

  return t(fallback);
}
