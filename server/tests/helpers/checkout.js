import request from 'supertest';

import { authHeader, register } from './auth.js';
import { addImage, addVariant, createCategory, createProduct } from './catalog.js';
import { approvedSeller } from './seller.js';

export const SHIPPING_RATES = Object.freeze({ cairo: 5000, giza: 6000, alexandria: 7000 });

let categoryCounter = 0;

export function setShippingRates(app, accessToken, rates = SHIPPING_RATES) {
  return request(app)
    .patch('/api/v1/seller/store/shipping')
    .set(authHeader(accessToken))
    .send({ rates });
}

/** A store that ships to the governorates the tests use, with one published product. */
export async function sellerWithProduct(app, mailer, { price = 100_000, stock = 5, sku } = {}) {
  const { seller, admin, storeId, store } = await approvedSeller(app, mailer);

  await setShippingRates(app, seller.accessToken).expect(200);

  categoryCounter += 1;
  const category = await createCategory(app, admin.accessToken, {
    name: { ar: 'إلكترونيات', en: `Electronics ${categoryCounter}` },
  });

  const created = await createProduct(app, seller.accessToken, category.id).expect(201);
  const productId = created.body.data.product.id;

  const variant = await addVariant(app, seller.accessToken, productId, {
    sku: sku ?? `SKU-${categoryCounter}`,
    price,
    stock,
  }).expect(201);

  await addImage(app, seller.accessToken, productId).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${productId}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return {
    seller,
    admin,
    store,
    storeId,
    productId,
    variantId: variant.body.data.product.variants[0].id,
    price,
  };
}

/** A logged-in customer account. Ordering does not need a confirmed email. */
export async function customer(app, overrides = {}) {
  const { response } = await register(app, overrides);

  return { id: response.body.data.user.id, accessToken: response.body.data.accessToken };
}

export function createAddress(app, accessToken, overrides = {}) {
  return request(app)
    .post('/api/v1/addresses')
    .set(authHeader(accessToken))
    .send({
      recipientName: 'Bassam Hassan',
      phone: '01012345678',
      governorate: 'cairo',
      city: 'Cairo',
      street: 'El Nasr Street 12',
      building: '4',
      floor: '2',
      apartment: '7',
      ...overrides,
    });
}

export function addToCart(app, accessToken, { productId, variantId, quantity = 1 }) {
  return request(app)
    .post('/api/v1/cart/items')
    .set(authHeader(accessToken))
    .send({ productId, variantId, quantity });
}

let keyCounter = 0;

export function newIdempotencyKey() {
  keyCounter += 1;
  return `test-key-${Date.now()}-${keyCounter}`;
}

/** The number the courier would call in a test checkout. */
export const CONTACT_PHONE = '01012345678';

export function checkout(app, accessToken, body = {}, key = newIdempotencyKey()) {
  return request(app)
    .post('/api/v1/orders')
    .set(authHeader(accessToken))
    .set('Idempotency-Key', key)
    .send({ contactPhone: CONTACT_PHONE, ...body });
}

export function transition(app, accessToken, sellerOrderId, body) {
  return request(app)
    .post(`/api/v1/seller/orders/${sellerOrderId}/transitions`)
    .set(authHeader(accessToken))
    .send(body);
}

/** A customer with one address and one line in the cart, ready to check out. */
export async function readyCustomer(app, seller, { quantity = 1, governorate = 'cairo' } = {}) {
  const buyer = await customer(app);
  const address = await createAddress(app, buyer.accessToken, { governorate }).expect(201);

  await addToCart(app, buyer.accessToken, {
    productId: seller.productId,
    variantId: seller.variantId,
    quantity,
  }).expect(201);

  return { ...buyer, addressId: address.body.data.address.id };
}
