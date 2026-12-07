import request from 'supertest';

import { authHeader } from './auth.js';

export const IMAGE = Object.freeze({
  publicId: 'marketplace/products/test-image',
  url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  width: 800,
  height: 600,
});

export async function createCategory(app, accessToken, overrides = {}) {
  const response = await request(app)
    .post('/api/v1/admin/categories')
    .set(authHeader(accessToken))
    .send({ name: { ar: 'إلكترونيات', en: 'Electronics' }, ...overrides })
    .expect(201);

  return response.body.data.category;
}

export function createProduct(app, accessToken, categoryId, overrides = {}) {
  return request(app)
    .post('/api/v1/seller/products')
    .set(authHeader(accessToken))
    .send({
      name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
      description: { ar: 'سماعة بلوتوث ببطارية طويلة وتوصيل سريع', en: 'Bluetooth headphones' },
      categoryId,
      ...overrides,
    });
}

export function addVariant(app, accessToken, productId, overrides = {}) {
  return request(app)
    .post(`/api/v1/seller/products/${productId}/variants`)
    .set(authHeader(accessToken))
    .send({
      sku: 'HP-BLACK',
      price: 120_000,
      stock: 5,
      attributes: { color: 'black' },
      ...overrides,
    });
}

export function addImage(app, accessToken, productId, overrides = {}) {
  return request(app)
    .post(`/api/v1/seller/products/${productId}/images`)
    .set(authHeader(accessToken))
    .send({ ...IMAGE, ...overrides });
}

/** A product that satisfies every publish rule: one variant, one image. */
export async function readyProduct(app, accessToken, categoryId, overrides = {}) {
  const created = await createProduct(app, accessToken, categoryId, overrides).expect(201);
  const id = created.body.data.product.id;

  await addVariant(app, accessToken, id).expect(201);
  await addImage(app, accessToken, id).expect(201);

  return id;
}
