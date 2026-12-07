import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

const { app, mailer } = buildTestApp();

async function placedOrder(options = {}) {
  const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const buyer = await readyCustomer(app, seller, options);
  const response = await checkout(app, buyer.accessToken, {
    addressId: buyer.addressId,
  }).expect(201);

  return { seller, buyer, order: response.body.data.order };
}

function quote(accessToken, governorate = 'cairo') {
  return request(app)
    .post('/api/v1/orders/quote')
    .set(authHeader(accessToken))
    .send({ governorate });
}

/**
 * The order model carries what the brief asks for from the first order: an id
 * on every line, the price and the discount apart, a zero tax on the order, and
 * the delivery promise the buyer was shown (OPEN-13, OPEN-07, hooks on Order
 * Item).
 */
describe('the order model as the brief asks for it', () => {
  it('gives every order item its own id, and keeps price and discount apart', async () => {
    const { order } = await placedOrder();

    const item = order.sellers[0].items[0];
    expect(item.id).toMatch(/^[a-f0-9]{24}$/i);
    expect(item.unitPrice).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(item.discount).toEqual({ amount: 0, currency: 'EGP' });
    expect(item.lineTotal).toEqual({ amount: 100_000, currency: 'EGP' });

    const stored = await SellerOrder.findOne({ order: order.id });
    const storedItem = stored.items[0];
    expect(String(storedItem._id)).toBe(item.id);
    expect(storedItem.unitPriceMinor).toBe(100_000);
    expect(storedItem.discountMinor).toBe(0);
    expect(storedItem.lineTotalMinor).toBe(100_000);
  });

  it('records a zero tax on the order and on every part of it', async () => {
    const { order } = await placedOrder();

    expect(order.taxMinor).toEqual({ amount: 0, currency: 'EGP' });
    expect(order.sellers[0].taxMinor).toEqual({ amount: 0, currency: 'EGP' });

    const stored = await Order.findById(order.id);
    expect(stored.taxMinor).toBe(0);
    expect(stored.grandTotal).toBe(stored.subtotal + stored.shippingTotal + stored.taxMinor);
  });

  it('carries the store duration into the quote, and stores it on the order', async () => {
    const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

    await request(app)
      .patch('/api/v1/seller/store/shipping')
      .set(authHeader(seller.seller.accessToken))
      .send({
        rates: { cairo: 5000 },
        duration: { minDays: 2, maxDays: 4 },
      })
      .expect(200);

    const buyer = await readyCustomer(app, seller);

    const priced = await quote(buyer.accessToken).expect(200);
    expect(priced.body.data.quote.stores[0].deliveryDays).toEqual({ minDays: 2, maxDays: 4 });

    const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(
      201,
    );
    expect(placed.body.data.order.sellers[0].deliveryDuration).toEqual({
      minDays: 2,
      maxDays: 4,
    });
  });

  it('says nothing about a duration the store never set', async () => {
    const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, seller);

    const priced = await quote(buyer.accessToken).expect(200);
    expect(priced.body.data.quote.stores[0].deliveryDays).toBeNull();
  });
});

/**
 * OPEN-10: the seller stops an order only while it is Pending. After Confirmed
 * the parcel is being prepared and stopping it is the admin's decision.
 */
describe('who may cancel a seller order', () => {
  it('refuses the seller once the order is confirmed', async () => {
    const { seller, order } = await placedOrder();
    const sellerOrderId = order.sellers[0].id;

    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(
      200,
    );

    const response = await transition(app, seller.seller.accessToken, sellerOrderId, {
      to: 'cancelled',
      reason: 'Changed my mind after confirming',
    }).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('refuses the seller while the order is being processed, and lets the admin stop it', async () => {
    const { seller, order } = await placedOrder();
    const sellerOrderId = order.sellers[0].id;

    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(
      200,
    );
    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );

    await transition(app, seller.seller.accessToken, sellerOrderId, {
      to: 'cancelled',
      reason: 'The item turned out to be damaged',
    }).expect(409);

    const stopped = await request(app)
      .post(`/api/v1/admin/orders/${sellerOrderId}/transitions`)
      .set(authHeader(seller.admin.accessToken))
      .send({ to: 'cancelled', reason: 'The buyer phoned the store' })
      .expect(200);

    expect(stopped.body.data.order.cancelledBy).toBe('admin');
  });

  it('still lets the seller stop an order nobody has confirmed yet', async () => {
    const { seller, order } = await placedOrder();

    const stopped = await transition(app, seller.seller.accessToken, order.sellers[0].id, {
      to: 'cancelled',
      reason: 'Out of stock after all',
    }).expect(200);

    expect(stopped.body.data.order.cancelledBy).toBe('seller');
  });
});
