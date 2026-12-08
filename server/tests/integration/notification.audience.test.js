import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';
import { createAdmin, registerVerifiedSeller, submitApplication } from '../helpers/seller.js';
import { RETURN_REASON } from '../../src/modules/return/return.states.js';

/**
 * Who hears about what.
 *
 * The buyer's side has its own tests; this file is about the other two audiences: the shop that
 * has work to do, and the desk that watches the market. Every row here is also a claim that
 * somebody else does not get it.
 */

function inbox(app, accessToken) {
  return request(app).get('/api/v1/notifications').set(authHeader(accessToken));
}

function badges(app, accessToken) {
  return request(app).get('/api/v1/notifications/badges').set(authHeader(accessToken));
}

function types(rows) {
  return rows.map((row) => row.type);
}

/** A shop's own inbox, minus the verdict on its own application: every shop here was approved. */
function shopTypes(rows) {
  return rows.filter((row) => row.type !== 'application_decided').map((row) => row.type);
}

async function placedOrder(app, shop) {
  const buyer = await readyCustomer(app, shop);
  const response = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(
    201,
  );

  return { buyer, sellerOrderId: response.body.data.order.sellers[0].id };
}

async function deliveredOrder(app, shop) {
  const placed = await placedOrder(app, shop);

  for (const to of ['confirmed', 'processing']) {
    await transition(app, shop.seller.accessToken, placed.sellerOrderId, { to }).expect(200);
  }

  await transition(app, shop.seller.accessToken, placed.sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-777',
  }).expect(200);

  await transition(app, shop.seller.accessToken, placed.sellerOrderId, { to: 'delivered' }).expect(
    200,
  );

  return placed;
}

describe('the shop hears about its own work', () => {
  it('gets a row for a new order, and the buyer gets their own', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, shop);

    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);

    const shopInbox = await inbox(app, shop.seller.accessToken).expect(200);
    expect(shopTypes(shopInbox.body.data.notifications)).toEqual(['new_order']);
    const row = shopInbox.body.data.notifications.find((item) => item.type === 'new_order');
    expect(row.role).toBe('seller');
    expect(row.sellerOrder.id).toBeTruthy();
    expect(row.store.id).toBe(shop.storeId);

    const buyerInbox = await inbox(app, buyer.accessToken).expect(200);
    expect(types(buyerInbox.body.data.notifications)).toEqual(['order_status']);

    const counts = await badges(app, shop.seller.accessToken).expect(200);
    expect(counts.body.data.badges.orders).toBe(1);
    expect(counts.body.data.badges.returns).toBe(0);
    expect(counts.body.data.badges.products).toBe(0);
  });

  it('hears when the desk moves the order, but not when the shop moves it', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const { sellerOrderId } = await placedOrder(app, shop);

    await transition(app, shop.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);

    const afterShop = await inbox(app, shop.seller.accessToken).expect(200);
    expect(shopTypes(afterShop.body.data.notifications)).toEqual(['new_order']);

    await request(app)
      .post(`/api/v1/admin/orders/${sellerOrderId}/transitions`)
      .set(authHeader(shop.admin.accessToken))
      .send({ to: 'cancelled', note: 'طلب العميل الإلغاء' })
      .expect(200);

    const afterDesk = await inbox(app, shop.seller.accessToken).expect(200);
    expect(shopTypes(afterDesk.body.data.notifications)).toEqual([
      'seller_order_status',
      'new_order',
    ]);
    expect(afterDesk.body.data.notifications[0].data.status).toBe('cancelled');
  });

  it('gets the return request, and the buyer gets the decision', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const { buyer, sellerOrderId } = await deliveredOrder(app, shop);

    const opened = await request(app)
      .post('/api/v1/returns')
      .set(authHeader(buyer.accessToken))
      .send({ sellerOrderId, reason: RETURN_REASON.DEFECTIVE, note: 'المنتج وصل مكسور' })
      .expect(201);

    const returnId = opened.body.data.return.id;

    const shopInbox = await inbox(app, shop.seller.accessToken).expect(200);
    expect(types(shopInbox.body.data.notifications)).toContain('return_requested');
    const requestRow = shopInbox.body.data.notifications.find(
      (row) => row.type === 'return_requested',
    );
    expect(requestRow.returnRequest.id).toBe(returnId);

    const shopBadges = await badges(app, shop.seller.accessToken).expect(200);
    expect(shopBadges.body.data.badges.returns).toBe(1);

    await request(app)
      .post(`/api/v1/seller/returns/${returnId}/decision`)
      .set(authHeader(shop.seller.accessToken))
      .send({ decision: 'approve' })
      .expect(200);

    const buyerInbox = await inbox(app, buyer.accessToken).expect(200);
    expect(types(buyerInbox.body.data.notifications)).toContain('return_decided');
    const decision = buyerInbox.body.data.notifications.find(
      (row) => row.type === 'return_decided',
    );
    expect(decision.role).toBe('customer');
    expect(decision.returnRequest.id).toBe(returnId);
  });

  it('tells the desk when a return is escalated past the shop', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const { buyer, sellerOrderId } = await deliveredOrder(app, shop);

    const opened = await request(app)
      .post('/api/v1/returns')
      .set(authHeader(buyer.accessToken))
      .send({ sellerOrderId, reason: RETURN_REASON.DEFECTIVE })
      .expect(201);

    await request(app)
      .post(`/api/v1/seller/returns/${opened.body.data.return.id}/decision`)
      .set(authHeader(shop.seller.accessToken))
      .send({ decision: 'reject', note: 'المنتج مستعمل' })
      .expect(200);

    await request(app)
      .post(`/api/v1/returns/${opened.body.data.return.id}/escalate`)
      .set(authHeader(buyer.accessToken))
      .send({ note: 'المتجر رفض والمنتج فعلاً مكسور' })
      .expect(200);

    const deskInbox = await inbox(app, shop.admin.accessToken).expect(200);
    expect(types(deskInbox.body.data.notifications)).toContain('return_escalated');

    const deskBadges = await badges(app, shop.admin.accessToken).expect(200);
    expect(deskBadges.body.data.badges.returns).toBe(1);
  });
});

describe('the desk hears about the market', () => {
  it('gets every new application, and the applicant gets the verdict', async () => {
    const { app, mailer } = buildTestApp();
    const admin = await createAdmin(app);
    const applicant = await registerVerifiedSeller(app, mailer);

    const application = await submitApplication(app, applicant.accessToken).expect(201);
    const applicationId = application.body.data.application.id;

    const deskInbox = await inbox(app, admin.accessToken).expect(200);
    expect(types(deskInbox.body.data.notifications)).toContain('application_submitted');

    const deskBadges = await badges(app, admin.accessToken).expect(200);
    expect(deskBadges.body.data.badges.applications).toBe(1);

    await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(admin.accessToken))
      .send({})
      .expect(200);

    const applicantInbox = await inbox(app, applicant.accessToken).expect(200);
    expect(types(applicantInbox.body.data.notifications)).toContain('application_decided');
    const verdict = applicantInbox.body.data.notifications.find(
      (row) => row.type === 'application_decided',
    );
    expect(verdict.application.id).toBe(applicationId);

    const after = await badges(app, admin.accessToken).expect(200);
    expect(after.body.data.badges.applications).toBe(0);
  });

  it('gets told when a variant runs out', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer, { stock: 4 });

    await request(app)
      .post(`/api/v1/seller/products/${shop.productId}/variants/${shop.variantId}/stock`)
      .set(authHeader(shop.seller.accessToken))
      .send({ quantity: 0, note: 'خلص من المخزن' })
      .expect(200);

    const shopInbox = await inbox(app, shop.seller.accessToken).expect(200);
    expect(types(shopInbox.body.data.notifications)).toContain('stock_out');
    const out = shopInbox.body.data.notifications.find((row) => row.type === 'stock_out');
    expect(out.product.id).toBe(shop.productId);

    const deskInbox = await inbox(app, shop.admin.accessToken).expect(200);
    expect(types(deskInbox.body.data.notifications)).toContain('stock_out');

    const shopBadges = await badges(app, shop.seller.accessToken).expect(200);
    expect(shopBadges.body.data.badges.products).toBe(1);
  });
});

describe('a message reaches the other side once', () => {
  it('keeps one unread row per conversation until it is read', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    const opened = await request(app)
      .post('/api/v1/chat/conversations')
      .set(authHeader(shop.seller.accessToken))
      .send({ userId: buyer.id })
      .expect(201);

    const conversationId = opened.body.data.conversation.id;

    for (const body of ['أهلاً بيك', 'الشحنة طلعت النهاردة']) {
      await request(app)
        .post(`/api/v1/chat/conversations/${conversationId}/messages`)
        .set(authHeader(shop.seller.accessToken))
        .send({ body })
        .expect(201);
    }

    const buyerInbox = await inbox(app, buyer.accessToken).expect(200);
    const chatRows = buyerInbox.body.data.notifications.filter(
      (row) => row.type === 'chat_message',
    );
    expect(chatRows).toHaveLength(1);
    expect(chatRows[0].conversation.id).toBe(conversationId);

    // Two unread messages in one conversation: one row, two messages.
    const buyerBadges = await badges(app, buyer.accessToken).expect(200);
    expect(buyerBadges.body.data.badges.messages).toBe(2);

    // The seller sees none of their own message as a notification.
    const shopInbox = await inbox(app, shop.seller.accessToken).expect(200);
    expect(types(shopInbox.body.data.notifications)).not.toContain('chat_message');

    await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/read`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    const afterRead = await badges(app, buyer.accessToken).expect(200);
    expect(afterRead.body.data.badges.messages).toBe(0);
  });
});

describe('one role never reads another', () => {
  it('keeps each shop to its own rows', async () => {
    const { app, mailer } = buildTestApp();
    const first = await sellerWithProduct(app, mailer);
    const second = await sellerWithProduct(app, mailer);

    const buyer = await readyCustomer(app, first);
    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);

    const firstInbox = await inbox(app, first.seller.accessToken).expect(200);
    expect(shopTypes(firstInbox.body.data.notifications)).toEqual(['new_order']);

    const secondInbox = await inbox(app, second.seller.accessToken).expect(200);
    expect(shopTypes(secondInbox.body.data.notifications)).toEqual([]);

    const secondBadges = await badges(app, second.seller.accessToken).expect(200);
    expect(secondBadges.body.data.badges.orders).toBe(0);
  });

  it('keeps a shop out of the desk and a buyer out of both', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    await request(app)
      .get('/api/v1/admin/dashboard')
      .set(authHeader(shop.seller.accessToken))
      .expect(403);

    await request(app)
      .get('/api/v1/admin/dashboard')
      .set(authHeader(buyer.accessToken))
      .expect(403);

    await request(app).get('/api/v1/seller/orders').set(authHeader(buyer.accessToken)).expect(403);

    // A buyer's badges carry no shop or desk counters at all.
    const buyerBadges = await badges(app, buyer.accessToken).expect(200);
    expect(buyerBadges.body.data.badges).not.toHaveProperty('orders');
    expect(buyerBadges.body.data.badges).not.toHaveProperty('applications');
  });
});
