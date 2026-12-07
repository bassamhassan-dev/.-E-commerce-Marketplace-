import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

  return { app, mailer, seller };
}

async function placedOrder(app, seller) {
  const buyer = await readyCustomer(app, seller);
  const response = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(
    201,
  );

  return {
    buyer,
    orderId: response.body.data.order.id,
    sellerOrderId: response.body.data.order.sellers[0].id,
  };
}

function inbox(app, accessToken, query = '') {
  return request(app).get('/api/v1/notifications' + query).set(authHeader(accessToken));
}

describe('order notifications', () => {
  it('tells the customer the order arrived, in the app and by email', async () => {
    const { app, mailer, seller } = await setup();
    const { buyer } = await placedOrder(app, seller);

    const response = await inbox(app, buyer.accessToken).expect(200);

    expect(response.body.data.notifications).toHaveLength(1);
    expect(response.body.data.notifications[0].type).toBe('order_status');
    expect(response.body.data.notifications[0].data.status).toBe('pending');
    expect(response.body.data.notifications[0].read).toBe(false);
    expect(response.body.meta.unread).toBe(1);

    // The registration email is in the same outbox; the order email is the one
    // that names the order.
    const orderEmails = mailer.outbox.filter((message) => message.subject.includes('وصلنا طلبك'));
    expect(orderEmails).toHaveLength(1);
    expect(orderEmails[0].to).toContain('@');
  });

  it('follows the order through every status, and the parcel through its own', async () => {
    const { app, seller } = await setup();
    const { buyer, sellerOrderId } = await placedOrder(app, seller);

    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );
    await transition(app, seller.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-777',
    }).expect(200);

    await request(app)
      .post(`/api/v1/seller/orders/${sellerOrderId}/shipment/events`)
      .set(authHeader(seller.seller.accessToken))
      .send({ status: 'in_transit', note: 'غادر مركز الفرز' })
      .expect(201);

    const response = await inbox(app, buyer.accessToken).expect(200);
    const rows = response.body.data.notifications;

    // newest first: the parcel's step, then the four order steps.
    expect(rows.map((row) => row.data.status)).toEqual([
      'in_transit',
      'shipped',
      'processing',
      'confirmed',
      'pending',
    ]);
    expect(rows[0].type).toBe('shipment_status');
    expect(rows[1].data.trackingNumber).toBe('ARX-777');
    expect(response.body.meta.unread).toBe(5);
  });

  it('marks one notification read, then all of them', async () => {
    const { app, seller } = await setup();
    const { buyer, sellerOrderId } = await placedOrder(app, seller);
    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);

    const list = await inbox(app, buyer.accessToken).expect(200);
    const first = list.body.data.notifications[0];

    await request(app)
      .post(`/api/v1/notifications/${first.id}/read`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    const afterOne = await inbox(app, buyer.accessToken, '/unread-count').expect(200);
    expect(afterOne.body.data.unread).toBe(1);

    const all = await request(app)
      .post('/api/v1/notifications/read-all')
      .set(authHeader(buyer.accessToken))
      .expect(200);
    expect(all.body.data.marked).toBe(1);

    const afterAll = await inbox(app, buyer.accessToken, '/unread-count').expect(200);
    expect(afterAll.body.data.unread).toBe(0);
  });

  it('keeps one customer out of another customer notifications', async () => {
    const { app, seller } = await setup();
    const { buyer, sellerOrderId } = await placedOrder(app, seller);
    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);

    const owner = await inbox(app, buyer.accessToken).expect(200);
    const id = owner.body.data.notifications[0].id;

    const stranger = await customer(app);

    const list = await inbox(app, stranger.accessToken).expect(200);
    expect(list.body.data.notifications).toHaveLength(0);

    const response = await request(app)
      .post(`/api/v1/notifications/${id}/read`)
      .set(authHeader(stranger.accessToken))
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('needs a session to read an inbox', async () => {
    const { app } = await setup();

    await request(app).get('/api/v1/notifications').expect(401);
  });
});
