import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { SellerProfile } from '../../src/modules/seller/seller-profile.model.js';
import { Store } from '../../src/modules/seller/store.model.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { uriFilePath } from '../helpers/mongo-uri.js';

const SCRIPT = path.join(process.cwd(), 'scripts', 'seed.js');

function runSeed() {
  return execFileSync(process.execPath, [SCRIPT], {
    env: { ...process.env, MONGODB_URI: readFileSync(uriFilePath, 'utf8').trim() },
    encoding: 'utf8',
  });
}

describe('seed script', () => {
  it('fills an empty database with something a person can actually look at', async () => {
    const output = runSeed();

    expect(output).toMatch(/Seeded:/);
    expect(await User.countDocuments()).toBe(3);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
    expect(await Store.countDocuments({ status: 'active' })).toBe(1);
    expect(await SellerProfile.countDocuments({ status: 'approved' })).toBe(1);
    expect(await Product.countDocuments({ status: 'published' })).toBe(2);

    // The seeded data is reachable through the API, not just present in Mongo.
    const { app } = buildTestApp();
    const catalog = await request(app).get('/api/v1/products').expect(200);
    expect(catalog.body.data).toHaveLength(2);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'customer@example.com', password: 'Customer12345' })
      .expect(200);
    expect(login.body.data.accessToken).toBeTruthy();

    const store = await request(app).get('/api/v1/stores/cairo-books').expect(200);
    expect(store.body.data.store.shippingRates.cairo).toBe(3000);
  });

  it('does nothing on a second run', async () => {
    runSeed();
    const second = runSeed();

    expect(second).toMatch(/Already seeded/);
    expect(await User.countDocuments()).toBe(3);
  });
});
