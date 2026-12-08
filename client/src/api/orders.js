import { request } from '../lib/api';

/**
 * The buyer's own paths: the cart, the addresses, the quote and the orders.
 *
 * One module so the screens never build a URL themselves, and so the two rules
 * that matter are in one place: the cart lives on the server, and a checkout
 * carries an Idempotency-Key so a retry cannot make a second order.
 */

export function loadCart() {
  return request('/api/v1/cart').then((data) => data.cart);
}

export function addToCart({ productId, variantId, quantity = 1 }) {
  return request('/api/v1/cart/items', {
    method: 'POST',
    body: { productId, variantId, quantity },
  }).then((data) => data.cart);
}

export function updateCartLine(itemId, quantity) {
  return request('/api/v1/cart/items/' + itemId, {
    method: 'PATCH',
    body: { quantity },
  }).then((data) => data.cart);
}

export function removeCartLine(itemId) {
  return request('/api/v1/cart/items/' + itemId, { method: 'DELETE' }).then((data) => data.cart);
}

export function clearCart() {
  return request('/api/v1/cart', { method: 'DELETE' }).then((data) => data.cart);
}

export function loadAddresses() {
  return request('/api/v1/addresses').then((data) => data.addresses);
}

export function createAddress(body) {
  return request('/api/v1/addresses', { method: 'POST', body }).then((data) => data.address);
}

export function loadGovernorates() {
  return request('/api/v1/governorates', { auth: false }).then((data) => data.governorates);
}

/**
 * The cart priced for one governorate: the fee and the wait per store, and the
 * coupon if one was typed. The server prices the code, so the total this
 * returns is the total the order will charge.
 */
export function quoteCart(governorate, couponCode) {
  return request('/api/v1/orders/quote', {
    method: 'POST',
    body: couponCode ? { governorate, couponCode } : { governorate },
    timeout: 15000,
  }).then((data) => data.quote);
}

/**
 * The checkout. The key is the caller's, and the same key must come back with a
 * retry: that is what makes "the connection dropped, press again" safe.
 */
/** Does this code work on my cart, and what does it take off? Nothing is spent. */
export function quoteCoupon(code) {
  return request('/api/v1/coupons/quote', { method: 'POST', body: { code } }).then(
    (data) => data.coupon,
  );
}

export function placeOrder({ addressId, address, contactPhone, note, couponCode, idempotencyKey }) {
  // The API takes either a saved address or a full one, never both and never a
  // null in the other slot: the key is left out rather than sent empty.
  const body = { contactPhone, note };
  if (addressId) body.addressId = addressId;
  if (address) body.address = address;
  if (couponCode) body.couponCode = couponCode;

  return request('/api/v1/orders', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body,
    timeout: 20000,
  }).then((data) => data.order);
}

/**
 * Did this checkout land?
 *
 * The key the checkout was sent with, asked about on its own. A client whose
 * answer never arrived asks this rather than posting again: the order either
 * exists under that key or it never will, and neither answer creates a second
 * order.
 */
export function lookupOrderByKey(idempotencyKey) {
  return request('/api/v1/orders/by-key/' + encodeURIComponent(idempotencyKey)).then((data) =>
    data ? data.order : null,
  );
}

export function cancelOrder(orderId, reason) {
  return request('/api/v1/orders/' + orderId + '/cancel', {
    method: 'POST',
    body: { reason },
    timeout: 15000,
  }).then((data) => data.order);
}
