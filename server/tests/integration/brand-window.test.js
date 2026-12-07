import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { BrandWindow } from '../../src/modules/merch/brand-window.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

function as(app, token, method, url, body) {
  return request(app)[method](url).set(authHeader(token)).send(body ?? {});
}

/** A published product that carries a real photo, which is all the window needs. */
async function publishedProduct(app, seller, categoryId, name, sku = 'WIN-PUB') {
  const created = await createProduct(app, seller.accessToken, categoryId, {
    name: { ar: name, en: name },
  }).expect(201);
  const id = created.body.data.product.id;

  await addVariant(app, seller.accessToken, id, { sku }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await as(app, seller.accessToken, 'post', `/api/v1/seller/products/${id}/publish`).expect(200);

  return id;
}

async function setup() {
  const { app, mailer } = buildTestApp();
  const { admin, seller } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  return { app, admin, seller, category };
}

describe('الشباك', () => {
  it('says one true line, and passes only real published products behind the arch', async () => {
    const { app, admin, seller, category } = await setup();
    await publishedProduct(app, seller, category.id, 'سماعة لاسلكية');

    const { body } = await request(app).get('/api/v1/merch/window').expect(200);
    const window = body.data;

    expect(window.isActive).toBe(true);
    expect(window.line.ar).toBe('محلات مصر كلها في شباك واحد');

    // The photos are the catalogue's own, never a stock image and never invented.
    expect(window.products).toHaveLength(1);
    expect(window.products[0].image.url).toContain('res.cloudinary.com');
    expect(window.products[0].name.ar).toBe('سماعة لاسلكية');

    // Nothing else leaks out: no ids of unpublished rows, no store internals.
    expect(Object.keys(window).sort()).toEqual(['isActive', 'line', 'products']);
    expect(admin.accessToken).toBeTruthy();
  });

  it('drops a product that is not published, so the window cannot show a dead row', async () => {
    const { app, seller, category } = await setup();
    await publishedProduct(app, seller, category.id, 'منتج منشور');

    const draft = await createProduct(app, seller.accessToken, category.id, {
      name: { ar: 'منتج مسودة', en: 'Draft' },
    }).expect(201);
    await addVariant(app, seller.accessToken, draft.body.data.product.id, {
      sku: 'WIN-DRAFT',
    }).expect(201);
    await addImage(app, seller.accessToken, draft.body.data.product.id).expect(201);

    const { body } = await request(app).get('/api/v1/merch/window').expect(200);

    expect(body.data.products.map((product) => product.name.ar)).toEqual(['منتج منشور']);
  });

  it('is the admin’s to switch off and to reword, and a switched-off window returns nothing', async () => {
    const { app, admin, seller, category } = await setup();
    await publishedProduct(app, seller, category.id, 'منتج');

    const saved = await as(app, admin.accessToken, 'patch', '/api/v1/admin/merch/window', {
      line: { ar: 'كل اللي محتاجه من محلات بلدك' },
    }).expect(200);

    expect(saved.body.data.window.line.ar).toBe('كل اللي محتاجه من محلات بلدك');

    const read = await request(app).get('/api/v1/merch/window').expect(200);
    expect(read.body.data.line.ar).toBe('كل اللي محتاجه من محلات بلدك');

    await as(app, admin.accessToken, 'patch', '/api/v1/admin/merch/window', {
      isActive: false,
    }).expect(200);

    const off = await request(app).get('/api/v1/merch/window').expect(200);
    expect(off.body.data).toEqual({ isActive: false, line: null, products: [] });
  });

  it('keeps one row: saving twice updates the same block instead of stacking copies', async () => {
    const { app, admin } = await setup();

    await as(app, admin.accessToken, 'patch', '/api/v1/admin/merch/window', {
      line: { ar: 'أول جملة' },
    }).expect(200);
    await as(app, admin.accessToken, 'patch', '/api/v1/admin/merch/window', {
      line: { ar: 'تاني جملة' },
    }).expect(200);

    expect(await BrandWindow.countDocuments()).toBe(1);
  });

  it('refuses an empty line and a non-admin', async () => {
    const { app, admin, seller } = await setup();

    await as(app, admin.accessToken, 'patch', '/api/v1/admin/merch/window', {
      line: { ar: '   ' },
    }).expect(422);

    await as(app, seller.accessToken, 'patch', '/api/v1/admin/merch/window', {
      line: { ar: 'مش من حقه' },
    }).expect(403);
  });
});
