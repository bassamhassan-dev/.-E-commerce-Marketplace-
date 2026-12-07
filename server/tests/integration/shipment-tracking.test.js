import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { LedgerEntry } from '../../src/modules/ledger/ledger-entry.model.js';
import { ShipmentEvent } from '../../src/modules/order/shipment-event.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

function recordEvent(app, accessToken, sellerOrderId, body) {
  return request(app)
    .post(`/api/v1/seller/orders/${sellerOrderId}/shipment/events`)
    .set(authHeader(accessToken))
    .send(body);
}

/** A placed order, walked to `shipped`, with the parcel on its way. */
async function shippedOrder(app, mailer) {
  const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const seller = store.seller;
  const buyer = await readyCustomer(app, store);

  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const orderId = placed.body.data.order.id;
  const sellerOrderId = placed.body.data.order.sellers[0].id;

  await transition(app, seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, seller.accessToken, sellerOrderId, { to: 'processing' }).expect(200);
  await transition(app, seller.accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-123456',
  }).expect(200);

  return { seller, admin: store.admin, buyer, orderId, sellerOrderId };
}

describe('shipment tracking', () => {
  it('records the parcel trail and shows it to the buyer, newest first', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, buyer, orderId, sellerOrderId } = await shippedOrder(app, mailer);

    const first = await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'picked_up',
      location: 'Cairo',
      note: 'Parcel picked up from the store',
    }).expect(201);

    expect(first.body.data.order.shipment.trackingStatus).toBe('picked_up');
    expect(first.body.data.order.shipment.tracking).toHaveLength(1);

    await recordEvent(app, seller.accessToken, sellerOrderId, { status: 'in_transit' }).expect(201);
    await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'out_for_delivery',
    }).expect(201);

    const last = await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'delivered',
    }).expect(201);

    expect(last.body.data.order.shipment.trackingStatus).toBe('delivered');
    expect(last.body.data.order.shipment.trackingUpdatedAt).toBeTruthy();
    expect(last.body.data.order.shipment.tracking.map((event) => event.status)).toEqual([
      'delivered',
      'out_for_delivery',
      'in_transit',
      'picked_up',
    ]);
    expect(last.body.data.order.shipment.tracking[3].location).toBe('Cairo');

    // The buyer sees the same trail on their own order.
    const seen = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    const buyerShipment = seen.body.data.order.sellers[0].shipment;
    expect(buyerShipment.trackingStatus).toBe('delivered');
    expect(buyerShipment.tracking).toHaveLength(4);
    expect(buyerShipment.tracking[0].status).toBe('delivered');

    // The admin sees it too.
    const adminView = await request(app)
      .get(`/api/v1/admin/orders/${sellerOrderId}`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(adminView.body.data.order.shipment.tracking).toHaveLength(4);
  });

  it('keeps the time the courier reported, not when it was typed', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId } = await shippedOrder(app, mailer);

    await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'picked_up',
      occurredAt: '2026-12-06T09:30:00.000Z',
    }).expect(201);

    const response = await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'in_transit',
      occurredAt: '2026-12-07T08:00:00.000Z',
    }).expect(201);

    const trail = response.body.data.order.shipment.tracking;

    expect(trail.map((event) => event.status)).toEqual(['in_transit', 'picked_up']);
    expect(trail[1].occurredAt).toBe('2026-12-06T09:30:00.000Z');
  });

  /**
   * The one rule a later phase will be tempted to shortcut: the courier saying
   * "delivered" is parcel history, not money. Nothing moves until the seller's
   * own transition says the cash was collected.
   */
  it('never moves the order, the payment or the ledger', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId } = await shippedOrder(app, mailer);

    await recordEvent(app, seller.accessToken, sellerOrderId, { status: 'delivered' }).expect(201);

    const sellerView = await request(app)
      .get(`/api/v1/seller/orders/${sellerOrderId}`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(sellerView.body.data.order.status).toBe('shipped');
    expect(sellerView.body.data.order.paymentStatus).toBe('not_collected');
    expect(sellerView.body.data.order.collectedAmount.amount).toBe(0);
    expect(await LedgerEntry.countDocuments()).toBe(0);

    // And the seller's own delivery transition still does the money part.
    await transition(app, seller.accessToken, sellerOrderId, {
      to: 'delivered',
      collectedAmount: 105_000,
    }).expect(200);

    expect(await LedgerEntry.countDocuments()).toBe(2);
  });

  it('refuses a trail before the parcel has shipped', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, store);
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);

    const response = await recordEvent(
      app,
      store.seller.accessToken,
      placed.body.data.order.sellers[0].id,
      { status: 'picked_up' },
    ).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(await ShipmentEvent.countDocuments()).toBe(0);
  });

  it('closes the trail once the parcel is delivered', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId } = await shippedOrder(app, mailer);

    await recordEvent(app, seller.accessToken, sellerOrderId, { status: 'delivered' }).expect(201);

    const response = await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'in_transit',
    }).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
    expect(await ShipmentEvent.countDocuments()).toBe(1);
  });

  it('keeps one seller out of another seller order', async () => {
    const { app, mailer } = buildTestApp();
    const { sellerOrderId } = await shippedOrder(app, mailer);
    const stranger = await sellerWithProduct(app, mailer);

    await recordEvent(app, stranger.seller.accessToken, sellerOrderId, {
      status: 'picked_up',
    }).expect(404);

    expect(await ShipmentEvent.countDocuments()).toBe(0);
  });

  it('rejects a status that is not in the vocabulary', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, sellerOrderId } = await shippedOrder(app, mailer);

    const response = await recordEvent(app, seller.accessToken, sellerOrderId, {
      status: 'lost_in_the_sea',
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
