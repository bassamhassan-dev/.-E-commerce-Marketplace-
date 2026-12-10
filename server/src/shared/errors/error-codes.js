/**
 * Every error the API can return, with the HTTP status and the default message.
 * The code is the contract: clients branch on it, never on the message text.
 */
export const ERROR_DEFINITIONS = Object.freeze({
  VALIDATION_ERROR: { status: 422, message: 'Request validation failed' },
  UNAUTHENTICATED: { status: 401, message: 'Authentication required' },
  INVALID_CREDENTIALS: { status: 401, message: 'Email or password is incorrect' },
  // A password that is asked for again on a sensitive change (where the money
  // goes). 400 rather than 401: the session is fine, the password was not.
  PASSWORD_MISMATCH: { status: 400, message: 'That password is not right' },
  TOKEN_EXPIRED: { status: 401, message: 'Access token has expired' },
  INVALID_TOKEN: { status: 401, message: 'Access token is invalid' },
  INVALID_REFRESH_TOKEN: { status: 401, message: 'Refresh token is invalid' },
  REFRESH_TOKEN_EXPIRED: { status: 401, message: 'Refresh token has expired' },
  REFRESH_TOKEN_REUSED: {
    status: 401,
    message: 'Refresh token reuse detected, the whole session was revoked',
  },
  FORBIDDEN: { status: 403, message: 'You are not allowed to do this' },
  ROLE_FORBIDDEN: { status: 403, message: 'Your role is not allowed to do this' },
  NOT_RESOURCE_OWNER: { status: 403, message: 'This resource belongs to someone else' },
  NOT_FOUND: { status: 404, message: 'Resource not found' },
  ROUTE_NOT_FOUND: { status: 404, message: 'Route not found' },
  EMAIL_ALREADY_REGISTERED: {
    status: 409,
    message: 'An account with this email already exists',
  },
  EMAIL_NOT_VERIFIED: {
    status: 403,
    message: 'Confirm your email address first',
  },
  EMAIL_ALREADY_VERIFIED: { status: 409, message: 'This email address is already confirmed' },
  GOOGLE_TOKEN_INVALID: {
    status: 401,
    message: 'This Google sign-in token is not valid',
  },
  GOOGLE_EMAIL_NOT_VERIFIED: {
    status: 401,
    message: 'Google has not confirmed this email address',
  },
  GOOGLE_ACCOUNT_TAKEN: {
    status: 409,
    message: 'This email is already linked to a different Google account',
  },
  GOOGLE_SIGN_IN_DISABLED: {
    status: 503,
    message: 'Google sign-in is not configured on this server',
  },
  GOOGLE_LINK_ONLY_SIGN_IN: {
    status: 409,
    message: 'This account signs in with Google only; set a password before removing it',
  },
  PASSWORD_NOT_SET: {
    status: 409,
    message: 'This account signs in with Google; set a password from the reset link first',
  },
  EMAIL_VERIFICATION_INVALID: {
    status: 400,
    message: 'This confirmation link is invalid or has expired',
  },
  SELLER_APPLICATION_EXISTS: {
    status: 409,
    message: 'You already have a seller application',
  },
  SELLER_NOT_APPROVED: {
    status: 403,
    message: 'Your seller account is not approved yet',
  },
  STORE_NOT_ACTIVE: {
    status: 403,
    message: 'Your store is not active, selling is paused',
  },
  INVALID_STATE_TRANSITION: {
    status: 409,
    message: 'This change is not allowed from the current state',
  },
  CATEGORY_DEPTH_EXCEEDED: {
    status: 409,
    message: 'Categories are limited to three levels',
  },
  CATEGORY_MOVE_NOT_ALLOWED: {
    status: 409,
    message: 'A category cannot be moved under itself or one of its children',
  },
  CATEGORY_HAS_CHILDREN: {
    status: 409,
    message: 'This category still has subcategories',
  },
  CATEGORY_HAS_PRODUCTS: {
    status: 409,
    message: 'This category still has products',
  },
  PRODUCT_NOT_PUBLISHABLE: {
    status: 409,
    message: 'This product is not ready to be published',
  },
  PRODUCT_LOCKED: {
    status: 409,
    message: 'An admin hid this product, so the seller cannot change it',
  },
  SKU_TAKEN: { status: 409, message: 'This SKU is already used by another product' },
  IMAGE_UPLOAD_UNAVAILABLE: {
    status: 503,
    message: 'Image uploads are not configured on this server yet',
  },
  EMPTY_FILE: { status: 422, message: 'The file is empty' },
  FILE_TOO_LARGE: { status: 413, message: 'The file is larger than 5 MB' },
  UNREADABLE_FILE: { status: 422, message: 'This file could not be read as a sheet' },
  NO_ROWS: { status: 422, message: 'The sheet has no rows under its headings' },
  NO_NAME_COLUMN: { status: 422, message: 'The sheet needs a column for the product name' },
  AI_UNAVAILABLE: {
    status: 503,
    message: 'The writing service is not available right now, write the description yourself',
  },
  // The provider answered nothing before the time we allow it. A different
  // failure from AI_UNAVAILABLE: the service is up, the call was too big or the
  // provider was slow, and the same call is worth trying again smaller.
  AI_TIMEOUT: {
    status: 504,
    message: 'The writing service took too long to answer, try again in a moment',
  },
  IMAGE_LIMIT_REACHED: { status: 409, message: 'This product already has the maximum images' },
  STOCK_CONFLICT: { status: 409, message: 'The stock changed meanwhile, try again' },
  CART_EMPTY: { status: 409, message: 'Your cart is empty' },
  PRODUCT_UNAVAILABLE: {
    status: 409,
    message: 'This product is no longer available for sale',
  },
  OUT_OF_STOCK: { status: 409, message: 'Not enough stock for this item' },
  SHIPPING_NOT_AVAILABLE: {
    status: 409,
    message: 'This store does not ship to that governorate yet',
  },
  IDEMPOTENCY_KEY_REQUIRED: {
    status: 400,
    message: 'Send an Idempotency-Key header so a retry cannot create a second order',
  },
  IDEMPOTENCY_KEY_REUSED: {
    status: 409,
    message: 'This Idempotency-Key was already used for a different order',
  },
  ORDER_NOT_CANCELLABLE: {
    status: 409,
    message: 'This order can no longer be cancelled',
  },
  REVIEW_NOT_ALLOWED: {
    status: 409,
    message: 'You can review this order after every part of it is delivered',
  },
  REVIEW_ALREADY_EXISTS: {
    status: 409,
    message: 'You already reviewed this order',
  },
  REVIEW_NOT_EDITABLE: {
    status: 409,
    message: 'This review was hidden and can no longer be edited',
  },
  PAYMENT_AMOUNT_INVALID: {
    status: 422,
    message: 'The collected amount must match the order total',
  },
  SHIPPING_COMPANY_UNKNOWN: {
    status: 422,
    message: 'Choose a shipping company from your own list',
  },
  TRACKING_REQUIRED: {
    status: 422,
    message: 'A shipped order needs the shipping company and a tracking number',
  },
  ADDRESS_LIMIT_REACHED: {
    status: 409,
    message: 'You have saved the maximum number of addresses',
  },
  LEDGER_UNBALANCED: {
    status: 500,
    message: 'The ledger entry does not balance, so it was not written',
  },
  RETURN_WINDOW_CLOSED: {
    status: 409,
    message: 'The return window for this order has closed',
  },
  RETURN_ALREADY_EXISTS: {
    status: 409,
    message: 'This order already has a return request',
  },
  REFUND_EXCEEDS_COLLECTED: {
    status: 409,
    message: 'The refund is more than the money actually collected',
  },
  LEDGER_ENTRY_NOT_REVERSIBLE: {
    status: 409,
    message: 'This entry cannot be reversed',
  },
  COMMISSION_RATE_TAKEN: {
    status: 409,
    message: 'This seller already has a rate starting on that date',
  },
  REMITTANCE_ALREADY_RECORDED: {
    status: 409,
    message: 'A remittance is already recorded for this order',
  },
  REMITTANCE_ALREADY_REVIEWED: {
    status: 409,
    message: 'This remittance has already been reviewed',
  },
  REMITTANCE_AMOUNT_INVALID: {
    status: 422,
    message: 'The remitted amount does not match what was collected',
  },
  PAYMENT_NOT_COLLECTED: {
    status: 409,
    message: 'Nothing has been collected on this order yet',
  },
  COMMISSION_ALREADY_PAID: {
    status: 409,
    message: 'This commission payment is larger than what the seller owes',
  },
  COUPON_NOT_FOUND: { status: 404, message: 'Coupon not found' },
  COUPON_CODE_TAKEN: { status: 409, message: 'A coupon with this code already exists' },
  COUPON_RULES: { status: 422, message: 'The coupon breaks its own rules' },
  COUPON_INVALID: { status: 404, message: 'This coupon code does not exist' },
  COUPON_INACTIVE: { status: 409, message: 'This coupon is switched off' },
  COUPON_NOT_STARTED: { status: 409, message: 'This coupon has not started yet' },
  COUPON_EXPIRED: { status: 409, message: 'This coupon has expired' },
  COUPON_MIN_ORDER: { status: 409, message: 'The order is below this coupon minimum' },
  COUPON_USED_UP: { status: 409, message: 'This coupon has been used up' },
  COUPON_USER_LIMIT: { status: 409, message: 'This account has already used this coupon' },
  ACCOUNT_SUSPENDED: { status: 403, message: 'This account is suspended' },
  ACCOUNT_DELETED: { status: 403, message: 'This account no longer exists' },
  SELF_TARGET_FORBIDDEN: { status: 409, message: 'An admin cannot do this to their own account' },
  LAST_ADMIN: { status: 409, message: 'The last remaining admin cannot be demoted or deleted' },
  USER_HAS_OPEN_ORDERS: {
    status: 409,
    message: 'This account still has open orders, suspend it instead of deleting it',
  },
  DUPLICATE_KEY: { status: 409, message: 'This value is already taken' },
  CHAT_SELF_MESSAGE: {
    status: 409,
    message: 'You cannot start a conversation with your own account',
  },
  CHAT_MESSAGE_NOT_AN_IMAGE: {
    status: 422,
    message: 'Only a photo can be taken back from a thread',
  },
  CHAT_IMAGE_DELETE_FAILED: {
    status: 502,
    message: 'The photo could not be deleted from storage, so it is still in the thread',
  },
  RATE_LIMITED: { status: 429, message: 'Too many requests, try again later' },
  INTERNAL_ERROR: { status: 500, message: 'Something went wrong' },
  DATABASE_UNAVAILABLE: { status: 503, message: 'Database is not available' },
});

export const ERROR_CODES = Object.freeze(
  Object.fromEntries(Object.keys(ERROR_DEFINITIONS).map((code) => [code, code])),
);
