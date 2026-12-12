import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { InventoryMovement } from '../../src/modules/inventory/inventory.model.js';
import { Order } from '../../src/modules/order/order.model.js';
import { OrderTransition } from '../../src/modules/order/order-transition.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { Shipment } from '../../src/modules/order/shipment.model.js';
import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  CONTACT_PHONE,
  addToCart,
  checkout,
  createAddress,
  customer,
  newIdempotencyKey,
  readyCustomer,
  sellerWithProduct,
  setShippingRates,
} from '../helpers/checkout.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const first = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const second = await sellerWithProduct(app, mailer, { price: 50_000, stock: 8 });

  return { app, first, second };
}

function stockOf(product) {
  return product.variants[0].stock;
}

describe('checkout', () => {
  it('turns one cart from two stores into one order, two seller orders and two shipments', async () => {
    const { app, first, second } = await setup();
    const buyer = await customer(app);
    const address = await createAddress(app, buyer.accessToken).expect(201);

    await addToCart(app, buyer.accessToken, {
      productId: first.productId,
      variantId: first.variantId,
      quantity: 1,
    }).expect(201);
    await addToCart(app, buyer.accessToken, {
      productId: second.productId,
      variantId: second.variantId,
      quantity: 2,
    }).expect(201);

    const response = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
    }).expect(201);

    const order = response.body.data.order;

    expect(order.number).toMatch(/^MP-\d{6}$/);
    expect(order.status).toBe('pending');
    expect(order.paymentStatus).toBe('not_collected');
    expect(order.paymentMethod).toBe('cod');
    expect(order.itemsCount).toBe(3);
    expect(order.subtotal).toEqual({ amount: 200_000, currency: 'EGP' });
    expect(order.shippingTotal).toEqual({ amount: 10_000, currency: 'EGP' });
    expect(order.grandTotal).toEqual({ amount: 210_000, currency: 'EGP' });
    expect(order.sellers).toHaveLength(2);
    expect(order.timeline).toHaveLength(2);

    const sellerNumbers = order.sellers.map((sellerOrder) => sellerOrder.number).sort();
    expect(sellerNumbers).toEqual([`${order.number}-1`, `${order.number}-2`]);

    /* The confirmation groups the lines by seller too, and it has to name the
       store the same way the checkout summary does: one string per store. */
    expect(order.sellers.map((sellerOrder) => sellerOrder.store.name).sort()).toEqual(
      [first.store.name, second.store.name].sort(),
    );

    expect(await Order.countDocuments()).toBe(1);
    expect(await SellerOrder.countDocuments()).toBe(2);
    expect(await Shipment.countDocuments()).toBe(2);
    expect(await OrderTransition.countDocuments()).toBe(2);

    expect(stockOf(await Product.findById(first.productId))).toBe(4);
    expect(stockOf(await Product.findById(second.productId))).toBe(6);

    const movements = await InventoryMovement.find({ reason: 'order' }).sort({ delta: 1 });
    expect(movements).toHaveLength(2);
    expect(movements.map((movement) => movement.delta)).toEqual([-2, -1]);

    const cart = await request(app)
      .get('/api/v1/cart')
      .set(authHeader(buyer.accessToken))
      .expect(200);
    expect(cart.body.data.cart.items).toHaveLength(0);
  });

  it('charges the price at checkout, not the price when the cart was filled', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first, { quantity: 1 });

    await request(app)
      .patch(`/api/v1/seller/products/${first.productId}/variants/${first.variantId}`)
      .set(authHeader(first.seller.accessToken))
      .send({ price: 130_000 })
      .expect(200);

    const response = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    expect(response.body.data.order.sellers[0].items[0].unitPrice).toEqual({
      amount: 130_000,
      currency: 'EGP',
    });
    expect(response.body.data.order.grandTotal).toEqual({ amount: 135_000, currency: 'EGP' });
  });

  it('keeps the buyer name, address and sku as a snapshot on the seller order', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);

    const response = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    const [sellerOrder] = response.body.data.order.sellers;
    expect(sellerOrder.shippingAddress.recipientName).toBe('Bassam Hassan');
    expect(sellerOrder.shippingAddress.governorate).toBe('cairo');
    expect(sellerOrder.items[0].sku).toBeTruthy();
    expect(sellerOrder.commissionBase).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(sellerOrder.shippingFee).toEqual({ amount: 5000, currency: 'EGP' });
  });

  it('refuses a governorate the store does not ship to', async () => {
    const { app, first } = await setup();

    await setShippingRates(app, first.seller.accessToken, { giza: 6000 }).expect(200);

    const buyer = await readyCustomer(app, first, { governorate: 'cairo' });

    const response = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(409);

    expect(response.body.error.code).toBe('SHIPPING_NOT_AVAILABLE');
    expect(await Order.countDocuments()).toBe(0);
  });

  it('refuses a checkout with no Idempotency-Key', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);

    const response = await request(app)
      .post('/api/v1/orders')
      .set(authHeader(buyer.accessToken))
      .send({ addressId: buyer.addressId, contactPhone: CONTACT_PHONE })
      .expect(400);

    expect(response.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    expect(await Order.countDocuments()).toBe(0);
  });

  it('answers a retry with the same key with the same order', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);
    const key = newIdempotencyKey();

    const firstResponse = await checkout(
      app,
      buyer.accessToken,
      { addressId: buyer.addressId },
      key,
    ).expect(201);

    const retry = await checkout(
      app,
      buyer.accessToken,
      { addressId: buyer.addressId },
      key,
    ).expect(200);

    expect(retry.body.data.order.id).toBe(firstResponse.body.data.order.id);
    expect(await Order.countDocuments()).toBe(1);
    expect(stockOf(await Product.findById(first.productId))).toBe(4);
  });

  it('refuses to reuse the same key for a different cart', async () => {
    const { app, first, second } = await setup();
    const buyer = await readyCustomer(app, first);
    const key = newIdempotencyKey();

    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }, key).expect(201);

    await addToCart(app, buyer.accessToken, {
      productId: second.productId,
      variantId: second.variantId,
      quantity: 1,
    }).expect(201);

    const response = await checkout(
      app,
      buyer.accessToken,
      { addressId: buyer.addressId },
      key,
    ).expect(409);

    expect(response.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await Order.countDocuments()).toBe(1);
  });

  it('refuses to check out an empty cart', async () => {
    const { app } = await setup();
    const buyer = await customer(app);
    const address = await createAddress(app, buyer.accessToken).expect(201);

    const response = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
    }).expect(409);

    expect(response.body.error.code).toBe('CART_EMPTY');
  });

  it('never sells the same last unit twice', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer, { price: 90_000, stock: 1 });
    const early = await readyCustomer(app, seller);
    const late = await readyCustomer(app, seller);

    const [firstResponse, secondResponse] = await Promise.all([
      checkout(app, early.accessToken, { addressId: early.addressId }),
      checkout(app, late.accessToken, { addressId: late.addressId }),
    ]);

    const statuses = [firstResponse.status, secondResponse.status].sort();
    expect(statuses).toEqual([201, 409]);

    expect(await Order.countDocuments()).toBe(1);
    expect(stockOf(await Product.findById(seller.productId))).toBe(0);
    expect(await InventoryMovement.countDocuments({ reason: 'order' })).toBe(1);
  });

  it('creates one order when the same checkout is sent twice at the same moment', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);
    const key = newIdempotencyKey();

    const [firstResponse, secondResponse] = await Promise.all([
      checkout(app, buyer.accessToken, { addressId: buyer.addressId }, key),
      checkout(app, buyer.accessToken, { addressId: buyer.addressId }, key),
    ]);

    expect(firstResponse.status).toBeLessThan(400);
    expect(secondResponse.status).toBeLessThan(400);
    expect(firstResponse.body.data.order.id).toBe(secondResponse.body.data.order.id);
    expect(await Order.countDocuments()).toBe(1);
    expect(stockOf(await Product.findById(first.productId))).toBe(4);
  });

  it('shows a seller only their own part of the order', async () => {
    const { app, first, second } = await setup();
    const buyer = await customer(app);
    const address = await createAddress(app, buyer.accessToken).expect(201);

    await addToCart(app, buyer.accessToken, {
      productId: first.productId,
      variantId: first.variantId,
      quantity: 1,
    }).expect(201);
    await addToCart(app, buyer.accessToken, {
      productId: second.productId,
      variantId: second.variantId,
      quantity: 1,
    }).expect(201);

    const order = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
    }).expect(201);

    const mine = await request(app)
      .get('/api/v1/seller/orders')
      .set(authHeader(first.seller.accessToken))
      .expect(200);

    expect(mine.body.data.orders).toHaveLength(1);
    expect(mine.body.data.orders[0].order.number).toBe(order.body.data.order.number);
    expect(mine.body.data.orders[0].items).toHaveLength(1);
    expect(mine.body.data.orders[0].id).not.toBe(order.body.data.order.sellers[1].id);

    const other = await request(app)
      .get(`/api/v1/seller/orders/${order.body.data.order.sellers[1].id}`)
      .set(authHeader(first.seller.accessToken))
      .expect(404);

    expect(other.body.error.code).toBe('NOT_FOUND');
  });

  it('keeps one customer out of another customer order', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);
    const stranger = await customer(app);

    const order = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    const response = await request(app)
      .get(`/api/v1/orders/${order.body.data.order.id}`)
      .set(authHeader(stranger.accessToken))
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});

/**
 * The question a client asks when the answer to its checkout never arrived.
 * The order can exist under the key even though the browser gave up waiting,
 * and this is the only honest way for the screen to tell "your order is here"
 * from "it genuinely failed".
 */
describe('a checkout whose answer was lost', () => {
  const lookUp = (app, accessToken, key) =>
    request(app).get(`/api/v1/orders/by-key/${key}`).set(authHeader(accessToken));

  it('answers the key it was sent with the order that key made', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);
    const key = newIdempotencyKey();

    const created = await checkout(
      app,
      buyer.accessToken,
      { addressId: buyer.addressId },
      key,
    ).expect(201);

    const found = await lookUp(app, buyer.accessToken, key).expect(200);

    expect(found.body.data.order.id).toBe(created.body.data.order.id);
    expect(found.body.data.order.number).toBe(created.body.data.order.number);
    expect(found.body.data.order.timeline).toHaveLength(1);
  });

  it('answers nothing for a key that made no order', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);

    const response = await lookUp(app, buyer.accessToken, newIdempotencyKey()).expect(200);

    expect(response.body.data.order).toBeNull();
    expect(await Order.countDocuments()).toBe(0);
  });

  it('answers nothing for another customer key', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);
    const stranger = await customer(app);
    const key = newIdempotencyKey();

    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }, key).expect(201);

    const response = await lookUp(app, stranger.accessToken, key).expect(200);

    expect(response.body.data.order).toBeNull();
  });

  it('refuses a key too short to be one', async () => {
    const { app, first } = await setup();
    const buyer = await readyCustomer(app, first);

    const response = await lookUp(app, buyer.accessToken, 'short').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
