import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

async function buyerWithTwoNotifications() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const buyer = await readyCustomer(app, seller);
  const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
  const sellerOrderId = placed.body.data.order.sellers[0].id;
  await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);

  return { app, buyer };
}

const inbox = (app, token, query = '') =>
  request(app).get('/api/v1/notifications' + query).set(authHeader(token));

describe('the notification list filters', () => {
  it('returns only the unread ones with ?unread=true, and keeps the unread count of the whole inbox', async () => {
    const { app, buyer } = await buyerWithTwoNotifications();
    const all = await inbox(app, buyer.accessToken).expect(200);
    expect(all.body.data.notifications).toHaveLength(2);

    await request(app)
      .post(`/api/v1/notifications/${all.body.data.notifications[0].id}/read`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    const unread = await inbox(app, buyer.accessToken, '?unread=true').expect(200);
    expect(unread.body.data.notifications).toHaveLength(1);
    expect(unread.body.data.notifications[0].read).toBe(false);
    expect(unread.body.data.notifications[0].id).toBe(all.body.data.notifications[1].id);
    expect(unread.body.meta.unread).toBe(1);

    const everything = await inbox(app, buyer.accessToken, '?unread=false').expect(200);
    expect(everything.body.data.notifications).toHaveLength(2);
  });

  it('pages the list and reports the total', async () => {
    const { app, buyer } = await buyerWithTwoNotifications();

    const first = await inbox(app, buyer.accessToken, '?limit=1&page=1').expect(200);
    const second = await inbox(app, buyer.accessToken, '?limit=1&page=2').expect(200);

    expect(first.body.data.notifications).toHaveLength(1);
    expect(second.body.data.notifications).toHaveLength(1);
    expect(first.body.data.notifications[0].id).not.toBe(second.body.data.notifications[0].id);
    expect(first.body.meta.total).toBe(2);
  });

  it('refuses a visitor, and a nonsense filter', async () => {
    const { app, buyer } = await buyerWithTwoNotifications();

    await request(app).get('/api/v1/notifications').expect(401);
    await request(app).get('/api/v1/notifications/badges').expect(401);
    await inbox(app, buyer.accessToken, '?limit=0').expect(422);
  });

  it('gives a buyer the two counts that apply to a buyer, and none of a shop\'s', async () => {
    const { app, buyer } = await buyerWithTwoNotifications();

    const counts = await request(app)
      .get('/api/v1/notifications/badges')
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(counts.body.data.badges).toEqual({ notifications: 2, messages: 0 });
  });
});
