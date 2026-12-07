import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { uriFilePath } from '../helpers/mongo-uri.js';
import { approvedSeller } from '../helpers/seller.js';

const SCRIPT = path.join(process.cwd(), 'scripts', 'backfill-search.js');

function runBackfill() {
  return execFileSync(process.execPath, [SCRIPT], {
    env: { ...process.env, MONGODB_URI: readFileSync(uriFilePath, 'utf8').trim() },
    encoding: 'utf8',
  });
}

async function publishedProduct(app, seller, categoryId, overrides) {
  const created = await createProduct(app, seller.accessToken, categoryId, overrides).expect(201);
  const id = created.body.data.product.id;

  await addVariant(app, seller.accessToken, id, { sku: `BACKFILL-${id.slice(-6)}` }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return id;
}

function search(app, q) {
  return request(app).get(`/api/v1/products?q=${encodeURIComponent(q)}`);
}

describe('search backfill script', () => {
  it('rebuilds the search text of a document saved before search existed', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin } = await approvedSeller(app, mailer);
    const category = await createCategory(app, admin.accessToken, {
      name: { ar: 'كتب', en: 'Books' },
    });

    const id = await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    expect((await search(app, 'مكتبة').expect(200)).body.data).toHaveLength(1);

    // The state an old document is in: no search field at all. Straight through
    // the driver, which is what a bulk write of the past would have left.
    await Product.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(id) },
      { $unset: { search: 1 } },
    );

    expect((await search(app, 'مكتبة').expect(200)).body.data).toEqual([]);

    const output = runBackfill();

    expect(output).toContain('Before: 1 products');
    expect(output).toContain('After: 0 products');
    expect(output).toContain('Rebuilt 1 products.');

    expect((await search(app, 'مكتبة').expect(200)).body.data).toHaveLength(1);
  });

  it('says so and changes nothing when there is nothing to fix', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin } = await approvedSeller(app, mailer);
    const category = await createCategory(app, admin.accessToken, {
      name: { ar: 'كتب', en: 'Books' },
    });

    await publishedProduct(app, seller, category.id, {
      name: { ar: 'مكتبة النور', en: 'Al Noor Books' },
    });

    const output = runBackfill();

    expect(output).toContain('Nothing to backfill');
    expect(output).not.toContain('Rebuilt');
  });
});
