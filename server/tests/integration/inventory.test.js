import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { InventoryMovement } from '../../src/modules/inventory/inventory.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const { seller, admin } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);
  const created = await createProduct(app, seller.accessToken, category.id).expect(201);

  return { app, seller, admin, category, productId: created.body.data.product.id };
}

function setStock(app, accessToken, productId, variantId, body) {
  return request(app)
    .post(`/api/v1/seller/products/${productId}/variants/${variantId}/stock`)
    .set(authHeader(accessToken))
    .send(body);
}

describe('inventory', () => {
  it('writes an opening movement when a variant starts with stock', async () => {
    const { app, seller, productId } = await setup();

    const response = await addVariant(app, seller.accessToken, productId, {
      sku: 'HP-1',
      stock: 7,
    }).expect(201);

    const variant = response.body.data.product.variants[0];
    const movements = await InventoryMovement.find({ product: productId });

    expect(movements).toHaveLength(1);
    expect(movements[0].reason).toBe('initial');
    expect(movements[0].delta).toBe(7);
    expect(movements[0].stockAfter).toBe(7);
    expect(String(movements[0].variantId)).toBe(variant.id);
  });

  it('records a movement for every stock change and skips a no-op', async () => {
    const { app, seller, productId } = await setup();
    const created = await addVariant(app, seller.accessToken, productId, {
      sku: 'HP-1',
      stock: 5,
    }).expect(201);
    const variantId = created.body.data.product.variants[0].id;

    const down = await setStock(app, seller.accessToken, productId, variantId, {
      quantity: 2,
      note: 'Two were damaged in the shop',
    }).expect(200);

    expect(down.body.data.stock).toBe(2);
    expect(down.body.data.movement.delta).toBe(-3);
    expect(down.body.data.movement.stockAfter).toBe(2);
    expect(down.body.data.movement.reason).toBe('manual_adjustment');

    const same = await setStock(app, seller.accessToken, productId, variantId, {
      quantity: 2,
    }).expect(200);
    expect(same.body.data.movement).toBeNull();

    expect(await InventoryMovement.countDocuments({ product: productId })).toBe(2);
  });

  it('lists the movements newest first', async () => {
    const { app, seller, productId } = await setup();
    const created = await addVariant(app, seller.accessToken, productId, {
      sku: 'HP-1',
      stock: 5,
    }).expect(201);
    const variantId = created.body.data.product.variants[0].id;

    await setStock(app, seller.accessToken, productId, variantId, { quantity: 9 }).expect(200);

    const list = await request(app)
      .get(`/api/v1/seller/products/${productId}/movements`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(list.body.meta.total).toBe(2);
    expect(list.body.data[0].delta).toBe(4);
    expect(list.body.data[1].reason).toBe('initial');
  });

  it('refuses to update or delete a movement', async () => {
    const { app, seller, productId } = await setup();
    await addVariant(app, seller.accessToken, productId, { sku: 'HP-1', stock: 5 }).expect(201);

    await expect(InventoryMovement.updateOne({}, { $set: { delta: 100 } })).rejects.toThrow(
      /append-only/,
    );
    await expect(InventoryMovement.deleteMany({})).rejects.toThrow(/append-only/);
  });

  it('refuses to remove the last active variant of a published product', async () => {
    const { app, seller, productId } = await setup();
    const created = await addVariant(app, seller.accessToken, productId, {
      sku: 'HP-1',
      stock: 5,
    }).expect(201);
    const variantId = created.body.data.product.variants[0].id;

    await addImage(app, seller.accessToken, productId).expect(201);
    await request(app)
      .post(`/api/v1/seller/products/${productId}/publish`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    const response = await request(app)
      .delete(`/api/v1/seller/products/${productId}/variants/${variantId}`)
      .set(authHeader(seller.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('PRODUCT_NOT_PUBLISHABLE');
  });

  it('answers 503 on image signing while Cloudinary is not configured', async () => {
    const { app, seller, productId } = await setup();

    const response = await request(app)
      .post(`/api/v1/seller/products/${productId}/images/signature`)
      .set(authHeader(seller.accessToken))
      .expect(503);

    expect(response.body.error.code).toBe('IMAGE_UPLOAD_UNAVAILABLE');
  });
});
