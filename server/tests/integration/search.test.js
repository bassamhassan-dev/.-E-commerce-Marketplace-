import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

function search(app, q, extra = '') {
  return request(app).get(`/api/v1/products?q=${encodeURIComponent(q)}${extra}`);
}

let skuCounter = 0;

/** A published product: a draft is invisible to search by design. */
async function publishedProduct(app, seller, categoryId, overrides = {}) {
  const created = await createProduct(app, seller.accessToken, categoryId, overrides).expect(201);
  const id = created.body.data.product.id;

  skuCounter += 1;
  await addVariant(app, seller.accessToken, id, { sku: `SKU-${skuCounter}` }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return id;
}

function suggest(app, q) {
  return request(app).get(`/api/v1/search/suggestions?q=${encodeURIComponent(q)}`);
}

/** A shop with a books category, ready to publish products into. */
async function shop(app, mailer, name = { ar: 'كتب', en: 'Books' }) {
  const { seller, admin, storeId } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken, { name });

  return { seller, admin, category, storeId };
}

describe('product search', () => {
  it('finds the product whatever spelling the buyer types', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    for (const typed of ['مكتبة', 'مكتبه', 'مَكْتَبَة', 'مكتب', 'نور']) {
      const found = await search(app, typed).expect(200);
      expect(found.body.data, `searching "${typed}"`).toHaveLength(1);
    }
  });

  it('treats the alef forms as one letter', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'أحمد للكتب', en: 'Ahmed Books' },
    });

    for (const typed of ['احمد', 'أحمد', 'إحمد', 'آحمد']) {
      const found = await search(app, typed).expect(200);
      expect(found.body.data, `searching "${typed}"`).toHaveLength(1);
    }
  });

  it('finds a near miss, where no letter sequence matches at all', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    // "مكتبا" shares no substring with "مكتبة"; the trigrams carry it.
    const found = await search(app, 'مكتبا النور').expect(200);
    expect(found.body.data).toHaveLength(1);

    const nothing = await search(app, 'ثلاجة كهربائية').expect(200);
    expect(nothing.body.data).toEqual([]);
  });

  it('does not search a draft, or a product in a suspended store', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, category, storeId } = await shop(app, mailer);

    await createProduct(app, seller.accessToken, category.id, {
      name: { ar: 'دفتر مسودة', en: 'Draft notebook' },
    }).expect(201);

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'دفتر منشور', en: 'Published notebook' },
    });

    const drafts = await search(app, 'مسودة').expect(200);
    expect(drafts.body.data).toEqual([]);

    expect((await search(app, 'منشور').expect(200)).body.data).toHaveLength(1);

    await request(app)
      .post(`/api/v1/admin/stores/${storeId}/suspend`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'Stopped selling for now' })
      .expect(200);

    const suspended = await search(app, 'منشور').expect(200);
    expect(suspended.body.data).toEqual([]);
  });
});

describe('the search text cannot go stale', () => {
  it('refuses a rename outside save(), which would leave the old text behind', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    const id = await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    await expect(
      Product.updateOne({ _id: id }, { $set: { name: { ar: 'اسم تاني', en: 'Another name' } } }),
    ).rejects.toThrow(/save\(\)/);

    // The document still answers to the name it was saved with.
    expect((await search(app, 'مكتبة').expect(200)).body.data).toHaveLength(1);
  });
});

describe('search suggestions', () => {
  it('answers with a short labelled list of what the buyer could open', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer, { ar: 'كتب ومكتبات', en: 'Books' });

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    const response = await suggest(app, 'مكتب').expect(200);
    const { suggestions, query } = response.body.data;

    expect(query).toBe('مكتب');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(8);

    const product = suggestions.find((item) => item.type === 'product');
    expect(product).toMatchObject({ type: 'product', label: { ar: 'مكتبة النور' } });
    expect(product.slug).toBeTruthy();

    const categoryHit = suggestions.find((item) => item.type === 'category');
    expect(categoryHit.label).toEqual({ ar: 'كتب ومكتبات', en: 'Books' });
  });

  it('caps the list so it stays one glance', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    for (let index = 0; index < 6; index += 1) {
      await publishedProduct(app, seller, category.id, {
        name: { ar: `كتاب رقم ${index}`, en: `Book ${index}` },
      });
    }

    const { suggestions } = (await suggest(app, 'كتاب').expect(200)).body.data;

    expect(suggestions.filter((item) => item.type === 'product')).toHaveLength(4);
    expect(suggestions.length).toBeLessThanOrEqual(8);
  });

  it('answers nothing for a single character, and refuses an empty query', async () => {
    const { app } = buildTestApp();

    const single = await suggest(app, 'ك').expect(200);
    expect(single.body.data.suggestions).toEqual([]);

    await request(app).get('/api/v1/search/suggestions').expect(422);
  });

  it('never suggests a draft product or a suspended store', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin, category, storeId } = await shop(app, mailer);

    await createProduct(app, seller.accessToken, category.id, {
      name: { ar: 'كتاب مسودة', en: 'Draft book' },
    }).expect(201);

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'كتاب منشور', en: 'Published book' },
    });

    expect((await suggest(app, 'كتاب').expect(200)).body.data.suggestions.length).toBeGreaterThan(
      0,
    );

    await request(app)
      .post(`/api/v1/admin/stores/${storeId}/suspend`)
      .set(authHeader(admin.accessToken))
      .send({ reason: 'Stopped selling for now' })
      .expect(200);

    const after = (await suggest(app, 'كتاب').expect(200)).body.data.suggestions;
    expect(after.filter((item) => item.type === 'product')).toEqual([]);
  });
});
