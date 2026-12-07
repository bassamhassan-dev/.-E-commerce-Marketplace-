import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, login } from '../helpers/auth.js';
import {
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';
import { createAdmin } from '../helpers/seller.js';

function suspend(app, accessToken, id, body = {}) {
  return request(app)
    .post(`/api/v1/admin/users/${id}/suspend`)
    .set(authHeader(accessToken))
    .send(body);
}

function reactivate(app, accessToken, id) {
  return request(app).post(`/api/v1/admin/users/${id}/reactivate`).set(authHeader(accessToken));
}

function setRole(app, accessToken, id, role) {
  return request(app)
    .post(`/api/v1/admin/users/${id}/role`)
    .set(authHeader(accessToken))
    .send({ role });
}

function remove(app, accessToken, id) {
  return request(app).delete(`/api/v1/admin/users/${id}`).set(authHeader(accessToken));
}

const publicProducts = (app) => request(app).get('/api/v1/products?limit=50').expect(200);

describe('account control', () => {
  it('shows the accounts list to the admin only', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const buyer = await customer(app);

    const list = await request(app)
      .get('/api/v1/admin/users')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(list.body.data.users.some((row) => row.id === buyer.id)).toBe(true);
    expect(list.body.data.users[0]).toHaveProperty('status');

    await request(app).get('/api/v1/admin/users').set(authHeader(buyer.accessToken)).expect(403);
  });

  it('stops a suspended account signing in, using an old token, or selling', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer);
    const admin = await createAdmin(app);

    expect(JSON.stringify((await publicProducts(app)).body)).toContain(seller.productId);

    const before = await User.findOne({ role: 'seller' });

    await suspend(app, admin.accessToken, before._id, { reason: 'شكاوى متكررة' }).expect(200);

    const refusedLogin = await login(app, { email: before.email });
    expect(refusedLogin.status).toBe(403);
    expect(refusedLogin.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const oldToken = await request(app)
      .get('/api/v1/cart')
      .set(authHeader(seller.seller.accessToken));
    expect(oldToken.status).toBe(403);
    expect(oldToken.body.error.code).toBe('ACCOUNT_SUSPENDED');

    expect(JSON.stringify((await publicProducts(app)).body)).not.toContain(seller.productId);

    await reactivate(app, admin.accessToken, before._id).expect(200);

    await login(app, { email: before.email }).expect(200);
    expect(JSON.stringify((await publicProducts(app)).body)).toContain(seller.productId);
  });

  it('refuses every admin action against the admin own account', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const self = await User.findById(admin.user.id);

    expect((await suspend(app, admin.accessToken, self._id).expect(409)).body.error.code).toBe(
      'SELF_TARGET_FORBIDDEN',
    );
    expect(
      (await setRole(app, admin.accessToken, self._id, 'customer').expect(409)).body.error.code,
    ).toBe('SELF_TARGET_FORBIDDEN');
    expect((await remove(app, admin.accessToken, self._id).expect(409)).body.error.code).toBe(
      'SELF_TARGET_FORBIDDEN',
    );

    expect(await User.countDocuments({ role: 'admin', deletedAt: null })).toBeGreaterThan(0);
  });

  it('promotes a buyer to seller and then to admin, and the new admin can read the list', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const buyer = await customer(app);

    await setRole(app, admin.accessToken, buyer.id, 'seller').expect(200);
    const promoted = await setRole(app, admin.accessToken, buyer.id, 'admin').expect(200);

    expect(promoted.body.data.user.role).toBe('admin');

    await request(app).get('/api/v1/admin/users').set(authHeader(buyer.accessToken)).expect(200);
  });

  it('will not delete an account that still has an open order', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer);
    const admin = await createAdmin(app);
    const buyer = await readyCustomer(app, seller);

    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);

    const refused = await remove(app, admin.accessToken, buyer.id).expect(409);
    expect(refused.body.error.code).toBe('USER_HAS_OPEN_ORDERS');

    await suspend(app, admin.accessToken, buyer.id).expect(200);
  });

  it('deletes softly: the person is gone, the order and the ledger stay', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer);
    const admin = await createAdmin(app);
    const buyer = await readyCustomer(app, seller);

    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);
    const orderId = placed.body.data.order.id ?? placed.body.data.order.order?.id;
    const storeOrder = await SellerOrder.findOne({ order: orderId });

    await transition(app, seller.seller.accessToken, storeOrder.id, { to: 'confirmed' }).expect(200);
    await transition(app, seller.seller.accessToken, storeOrder.id, { to: 'processing' }).expect(200);
    await transition(app, seller.seller.accessToken, storeOrder.id, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'TRK-1',
    }).expect(200);
    await transition(app, seller.seller.accessToken, storeOrder.id, { to: 'delivered' }).expect(200);

    const deleted = await remove(app, admin.accessToken, buyer.id).expect(200);

    expect(deleted.body.data.user.status).toBe('deleted');
    expect(deleted.body.data.user.email).not.toContain('@example');

    const stored = await User.findById(buyer.id);
    expect(stored.email).toBe(`deleted-${buyer.id}@deleted.invalid`);
    expect(stored.googleId).toBeUndefined();

    const order = await Order.findById(orderId);
    expect(String(order.customer)).toBe(String(buyer.id));
    expect(await SellerOrder.countDocuments({ order: order._id })).toBe(1);

    const refusedLogin = await login(app, { email: stored.email });
    expect(refusedLogin.status).toBe(401);
  });

  it('writes every one of these actions to the audit log', async () => {
    const { app, mailer } = buildTestApp();
    await sellerWithProduct(app, mailer);
    const admin = await createAdmin(app);
    const buyer = await customer(app);
    const target = await User.findById(buyer.id);

    await suspend(app, admin.accessToken, target._id, { reason: 'اختبار' }).expect(200);
    await reactivate(app, admin.accessToken, target._id).expect(200);
    await setRole(app, admin.accessToken, target._id, 'seller').expect(200);
    await remove(app, admin.accessToken, target._id).expect(200);

    const entries = await AuditLog.find({ resourceType: 'user', resourceId: String(target._id) });

    expect(entries.map((entry) => entry.action).sort()).toEqual([
      'user.delete',
      'user.reactivate',
      'user.role',
      'user.suspend',
    ]);
    expect(entries.every((entry) => String(entry.actor) === String(admin.user.id))).toBe(true);
    expect(entries.every((entry) => entry.path.includes('/admin/users'))).toBe(true);
  });
});
