import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { createAdmin, registerVerifiedSeller, submitApplication } from '../helpers/seller.js';

const { app, mailer } = buildTestApp();

async function pendingApplication() {
  const seller = await registerVerifiedSeller(app, mailer);
  const response = await submitApplication(app, seller.accessToken).expect(201);
  const admin = await createAdmin(app);

  return { seller, admin, applicationId: response.body.data.application.id };
}

describe('the admin review queue', () => {
  it('lists pending applications with the seller attached', async () => {
    const { seller, admin } = await pendingApplication();

    const response = await request(app)
      .get('/api/v1/admin/seller-applications?status=pending')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].seller).toMatchObject({
      email: seller.payload.email,
      emailVerified: true,
    });
    expect(response.body.meta).toMatchObject({ page: 1, limit: 20, total: 1, pages: 1 });
  });

  it('filters by status', async () => {
    await pendingApplication();

    const response = await request(app)
      .get('/api/v1/admin/seller-applications?status=approved')
      .set(authHeader((await createAdmin(app)).accessToken))
      .expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  it('rejects a status it does not know', async () => {
    const admin = await createAdmin(app);

    await request(app)
      .get('/api/v1/admin/seller-applications?status=whatever')
      .set(authHeader(admin.accessToken))
      .expect(422);
  });

  it('shows one application, and 404 for one that does not exist', async () => {
    const { admin, applicationId } = await pendingApplication();

    const response = await request(app)
      .get(`/api/v1/admin/seller-applications/${applicationId}`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(response.body.data.application.id).toBe(applicationId);

    await request(app)
      .get('/api/v1/admin/seller-applications/64b7f3f0a1b2c3d4e5f60718')
      .set(authHeader(admin.accessToken))
      .expect(404);
  });

  it('is closed to sellers and customers', async () => {
    const { seller } = await pendingApplication();

    await request(app)
      .get('/api/v1/admin/seller-applications')
      .set(authHeader(seller.accessToken))
      .expect(403);
  });
});

describe('POST approve', () => {
  it('creates an active store and records the decision', async () => {
    const { admin, applicationId, seller } = await pendingApplication();

    const response = await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(response.body.data.application.status).toBe('approved');
    expect(response.body.data.store).toMatchObject({
      status: 'active',
      name: 'Cairo Books',
      slug: 'cairo-books',
    });

    const audit = await AuditLog.findOne({ action: 'seller.application.approve' });
    expect(String(audit.actor)).toBe(String(admin.user._id));
    expect(audit.resourceId).toBe(applicationId);
    expect(audit.metadata.storeId).toBe(response.body.data.store.id);

    const store = await request(app)
      .get('/api/v1/seller/store')
      .set(authHeader(seller.accessToken))
      .expect(200);
    expect(store.body.data.store.status).toBe('active');
  });

  it('refuses a second decision on the same application', async () => {
    const { admin, applicationId } = await pendingApplication();
    await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    const again = await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(admin.accessToken))
      .expect(409);

    expect(again.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('refuses to approve an application that was rejected', async () => {
    const { admin, applicationId } = await pendingApplication();
    await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/reject`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'بيانات الحساب غير مكتملة' })
      .expect(200);

    const response = await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(admin.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('is closed to the seller', async () => {
    const { seller, applicationId } = await pendingApplication();

    await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
      .set(authHeader(seller.accessToken))
      .expect(403);
  });
});

describe('POST reject', () => {
  it('stores the reason and audits the decision', async () => {
    const { admin, applicationId } = await pendingApplication();

    const response = await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/reject`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'رقم المحفظة مش مطابق لاسم صاحب المتجر' })
      .expect(200);

    expect(response.body.data.application.status).toBe('rejected');
    expect(response.body.data.application.decisionReason).toContain('المحفظة');

    const audit = await AuditLog.findOne({ action: 'seller.application.reject' });
    expect(audit.metadata.reason).toContain('المحفظة');
  });

  it('needs a real reason', async () => {
    const { admin, applicationId } = await pendingApplication();

    const response = await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/reject`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'no' })
      .expect(422);

    expect(response.body.error.details.map((detail) => detail.field)).toContain('body.reason');
  });
});

describe('request more information', () => {
  it('parks the application and puts it back in the queue when the seller resubmits', async () => {
    const { admin, applicationId, seller } = await pendingApplication();

    await request(app)
      .post(`/api/v1/admin/seller-applications/${applicationId}/request-information`)
      .set(authHeader(admin.accessToken))
      .send({ message: 'من فضلك اكتب وصف أطول للمتجر ورقم محفظة تاني' })
      .expect(200);

    const waiting = await request(app)
      .get('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(waiting.body.data.application.status).toBe('more_information_required');
    expect(waiting.body.data.application.decisionReason).toContain('وصف أطول');

    const resubmitted = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({ storeDescription: 'كتب عربية وإنجليزية وأدوات مكتبية، توصيل لكل محافظات مصر' })
      .expect(200);

    expect(resubmitted.body.data.application.status).toBe('pending');

    const queue = await request(app)
      .get('/api/v1/admin/seller-applications?status=pending')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(queue.body.data.map((application) => application.id)).toContain(applicationId);
  });
});
