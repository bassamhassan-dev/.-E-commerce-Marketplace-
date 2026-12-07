import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const { seller, admin, storeId } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  return { app, seller, admin, category, storeId };
}

async function publishedProduct(app, seller, categoryId) {
  const created = await createProduct(app, seller.accessToken, categoryId).expect(201);
  const id = created.body.data.product.id;

  await addVariant(app, seller.accessToken, id).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return { id, slug: created.body.data.product.slug };
}

describe('admin moderation of products', () => {
  it('hides a published product, records why, and takes it out of the catalog', async () => {
    const { app, seller, admin, category } = await setup();
    const { id, slug } = await publishedProduct(app, seller, category.id);

    const response = await request(app)
      .post(`/api/v1/admin/products/${id}/hide`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'The photos do not match the product that arrived.' })
      .expect(200);

    expect(response.body.data.product.status).toBe('hidden');
    expect(response.body.data.product.hiddenReason).toBe(
      'The photos do not match the product that arrived.',
    );
    expect(response.body.data.product.hiddenBy).toBe(admin.user.id);

    await request(app).get(`/api/v1/products/${slug}`).expect(404);

    const entry = await AuditLog.findOne({ action: 'product.hide', resourceId: id });
    expect(entry).toBeTruthy();
    expect(entry.actorRole).toBe('admin');
    expect(entry.metadata.reason).toBe('The photos do not match the product that arrived.');
  });

  it('locks a hidden product to the seller until the admin restores it', async () => {
    const { app, seller, admin, category } = await setup();
    const { id } = await publishedProduct(app, seller, category.id);

    await request(app)
      .post(`/api/v1/admin/products/${id}/hide`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'A buyer reported the listing as misleading.' })
      .expect(200);

    const edit = await request(app)
      .patch(`/api/v1/seller/products/${id}`)
      .set(authHeader(seller.accessToken))
      .send({ name: { ar: 'اسم جديد', en: 'New name' } })
      .expect(409);
    expect(edit.body.error.code).toBe('PRODUCT_LOCKED');

    const republish = await request(app)
      .post(`/api/v1/seller/products/${id}/publish`)
      .set(authHeader(seller.accessToken))
      .expect(409);
    expect(republish.body.error.code).toBe('INVALID_STATE_TRANSITION');

    const restored = await request(app)
      .post(`/api/v1/admin/products/${id}/restore`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(restored.body.data.product.status).toBe('published');
    expect(restored.body.data.product.hiddenReason).toBeNull();

    const back = await request(app).get('/api/v1/products').expect(200);
    expect(back.body.meta.total).toBe(1);
  });

  it('refuses to hide a draft, because nobody could see it anyway', async () => {
    const { app, seller, admin, category } = await setup();
    const created = await createProduct(app, seller.accessToken, category.id).expect(201);

    const response = await request(app)
      .post(`/api/v1/admin/products/${created.body.data.product.id}/hide`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'A reason that is long enough to pass validation.' })
      .expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('lists products by status for the admin', async () => {
    const { app, seller, admin, category } = await setup();
    const { id } = await publishedProduct(app, seller, category.id);
    await createProduct(app, seller.accessToken, category.id, {
      name: { ar: 'مسودة', en: 'A draft' },
    }).expect(201);

    await request(app)
      .post(`/api/v1/admin/products/${id}/hide`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'A reason that is long enough to pass validation.' })
      .expect(200);

    const hidden = await request(app)
      .get('/api/v1/admin/products?status=hidden')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(hidden.body.meta.total).toBe(1);

    const drafts = await request(app)
      .get('/api/v1/admin/products?status=draft')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(drafts.body.meta.total).toBe(1);
  });

  it('keeps moderation out of the seller hands', async () => {
    const { app, seller, category } = await setup();
    const { id } = await publishedProduct(app, seller, category.id);

    await request(app)
      .post(`/api/v1/admin/products/${id}/hide`)
      .set(authHeader(seller.accessToken))
      .send({ reason: 'A seller trying to moderate their own product.' })
      .expect(403);
  });
});
