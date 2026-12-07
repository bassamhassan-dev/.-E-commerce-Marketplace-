import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { requireAuth, requireRole } from '../../src/modules/auth/auth.middleware.js';
import { requireActiveStore } from '../../src/modules/seller/store.middleware.js';
import { sendSuccess } from '../../src/shared/utils/response.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { approvedSeller, registerVerifiedSeller } from '../helpers/seller.js';

function sellRouter() {
  const router = Router();
  router.get('/products', requireAuth, requireRole('seller'), requireActiveStore(), (req, res) =>
    sendSuccess(res, { store: req.store.name }),
  );
  return router;
}

const { app, mailer } = buildTestApp({
  extraRouters: [{ path: '/test/sell', handler: sellRouter() }],
});

function suspend(app, admin, storeId, reason = 'شكاوى متكررة من العملاء') {
  return request(app)
    .post(`/api/v1/admin/stores/${storeId}/suspend`)
    .set(authHeader(admin.accessToken))
    .send({ reason });
}

describe('the seller sees and edits their store', () => {
  it('returns the approved store', async () => {
    const { seller } = await approvedSeller(app, mailer);

    const response = await request(app)
      .get('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(response.body.data.store).toMatchObject({
      name: 'Cairo Books',
      slug: 'cairo-books',
      status: 'active',
    });
  });

  it('updates the store details', async () => {
    const { seller } = await approvedSeller(app, mailer);

    const response = await request(app)
      .patch('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .send({ name: 'Cairo Books & Stationery', description: 'كتب وأدوات مكتبية' })
      .expect(200);

    expect(response.body.data.store.name).toBe('Cairo Books & Stationery');
    expect(response.body.data.store.slug).toBe('cairo-books');
  });

  it('refuses an empty update', async () => {
    const { seller } = await approvedSeller(app, mailer);

    await request(app)
      .patch('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .send({})
      .expect(422);
  });

  it('says plainly when there is no store yet', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await request(app)
      .get('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .expect(403);

    expect(response.body.error.code).toBe('SELLER_NOT_APPROVED');
  });
});

describe('the selling gate', () => {
  it('lets an active store through', async () => {
    const { seller } = await approvedSeller(app, mailer);

    const response = await request(app)
      .get('/test/sell/products')
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(response.body.data.store).toBe('Cairo Books');
  });

  it('stops a seller with no store', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await request(app)
      .get('/test/sell/products')
      .set(authHeader(seller.accessToken))
      .expect(403);

    expect(response.body.error.code).toBe('SELLER_NOT_APPROVED');
  });

  it('stops a suspended store, and resumes when the admin lifts it', async () => {
    const { seller, admin, storeId } = await approvedSeller(app, mailer);

    await suspend(app, admin, storeId).expect(200);

    const blocked = await request(app)
      .get('/test/sell/products')
      .set(authHeader(seller.accessToken))
      .expect(403);
    expect(blocked.body.error.code).toBe('STORE_NOT_ACTIVE');

    await request(app)
      .post(`/api/v1/admin/stores/${storeId}/reactivate`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    await request(app).get('/test/sell/products').set(authHeader(seller.accessToken)).expect(200);
  });
});

describe('suspension belongs to the admin', () => {
  it('records why, and who', async () => {
    const { admin, storeId } = await approvedSeller(app, mailer);

    const response = await suspend(app, admin, storeId).expect(200);

    expect(response.body.data.store.status).toBe('suspended');
    expect(response.body.data.store.statusReason).toContain('شكاوى');

    const audit = await AuditLog.findOne({ action: 'store.suspend' });
    expect(String(audit.actor)).toBe(String(admin.user._id));
    expect(audit.resourceId).toBe(storeId);
  });

  it('does not let the seller lift their own suspension', async () => {
    const { seller, admin, storeId } = await approvedSeller(app, mailer);
    await suspend(app, admin, storeId).expect(200);

    const response = await request(app)
      .post('/api/v1/seller/store/reactivate')
      .set(authHeader(seller.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('refuses to suspend twice', async () => {
    const { admin, storeId } = await approvedSeller(app, mailer);
    await suspend(app, admin, storeId).expect(200);

    const again = await suspend(app, admin, storeId).expect(409);
    expect(again.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('refuses a suspension without a reason, and one for an unknown store', async () => {
    const { admin, storeId } = await approvedSeller(app, mailer);

    await request(app)
      .post(`/api/v1/admin/stores/${storeId}/suspend`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'x' })
      .expect(422);

    await request(app)
      .post('/api/v1/admin/stores/64b7f3f0a1b2c3d4e5f60718/suspend')
      .set(authHeader(admin.accessToken))
      .send({ reason: 'مخالفة شروط البيع' })
      .expect(404);
  });
});

describe('the seller can close and reopen their own store', () => {
  it('deactivates, stops selling, and comes back', async () => {
    const { seller } = await approvedSeller(app, mailer);

    const closed = await request(app)
      .post('/api/v1/seller/store/deactivate')
      .set(authHeader(seller.accessToken))
      .expect(200);
    expect(closed.body.data.store.status).toBe('deactivated');

    await request(app).get('/test/sell/products').set(authHeader(seller.accessToken)).expect(403);

    const reopened = await request(app)
      .post('/api/v1/seller/store/reactivate')
      .set(authHeader(seller.accessToken))
      .expect(200);
    expect(reopened.body.data.store.status).toBe('active');
  });

  it('cannot deactivate a store twice', async () => {
    const { seller } = await approvedSeller(app, mailer);
    await request(app)
      .post('/api/v1/seller/store/deactivate')
      .set(authHeader(seller.accessToken))
      .expect(200);

    await request(app)
      .post('/api/v1/seller/store/deactivate')
      .set(authHeader(seller.accessToken))
      .expect(409);
  });
});

describe('the admin store list', () => {
  it('lists stores and filters by status', async () => {
    const { admin, storeId } = await approvedSeller(app, mailer);

    const all = await request(app)
      .get('/api/v1/admin/stores')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.meta.total).toBe(1);

    await suspend(app, admin, storeId).expect(200);

    const suspended = await request(app)
      .get('/api/v1/admin/stores?status=suspended')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(suspended.body.data[0].id).toBe(storeId);
  });

  it('is closed to sellers', async () => {
    const { seller } = await approvedSeller(app, mailer);

    await request(app).get('/api/v1/admin/stores').set(authHeader(seller.accessToken)).expect(403);
  });
});
