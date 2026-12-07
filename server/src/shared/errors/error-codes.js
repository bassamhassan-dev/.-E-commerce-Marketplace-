/**
 * Every error the API can return, with the HTTP status and the default message.
 * The code is the contract: clients branch on it, never on the message text.
 */
export const ERROR_DEFINITIONS = Object.freeze({
  VALIDATION_ERROR: { status: 422, message: 'Request validation failed' },
  UNAUTHENTICATED: { status: 401, message: 'Authentication required' },
  INVALID_CREDENTIALS: { status: 401, message: 'Email or password is incorrect' },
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
  IMAGE_LIMIT_REACHED: { status: 409, message: 'This product already has the maximum images' },
  STOCK_CONFLICT: { status: 409, message: 'The stock changed meanwhile, try again' },
  DUPLICATE_KEY: { status: 409, message: 'This value is already taken' },
  RATE_LIMITED: { status: 429, message: 'Too many requests, try again later' },
  INTERNAL_ERROR: { status: 500, message: 'Something went wrong' },
  DATABASE_UNAVAILABLE: { status: 503, message: 'Database is not available' },
});

export const ERROR_CODES = Object.freeze(
  Object.fromEntries(Object.keys(ERROR_DEFINITIONS).map((code) => [code, code])),
);
