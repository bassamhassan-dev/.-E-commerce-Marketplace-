import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Category } from '../../src/modules/category/category.model.js';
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
    expect(await User.countDocuments()).toBe(15);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
    expect(await Store.countDocuments({ status: 'active' })).toBe(13);
    expect(await SellerProfile.countDocuments({ status: 'approved' })).toBe(13);
    expect(await Category.countDocuments({ isActive: true })).toBe(95);
    expect(await Product.countDocuments({ status: 'published' })).toBe(109);

    // No two products may share a photo: a duplicated image means one of them
    // is wearing the other's picture.
    const withImages = await Product.find({ status: 'published' }).select('images');
    const urls = withImages.map((product) => product.images[0] && product.images[0].url);
    expect(new Set(urls).size).toBe(urls.length);

    // The seeded data is reachable through the API, not just present in Mongo.
    const { app } = buildTestApp();
    const catalog = await request(app).get('/api/v1/products?limit=50').expect(200);
    const products = catalog.body.data;

    expect(products.length).toBe(50);

    // A homepage grid needs every product to have a photo and a price.
    for (const product of products) {
      // A real photo: either a hosted stock shot or one of the repo's own
      // product images. Never a placeholder for something else.
      // A photo is a hosted URL or a file the app serves itself, from /img or
      // from /seed where the downloaded stock shots live.
      expect(product.images[0]?.url).toMatch(/^(https:\/\/|\/(img|seed)\/)/);
      expect(product.price.from).toBeGreaterThan(0);
      expect(product.variants[0].price).toBe(product.price.from);
    }

    // Every root category has enough behind it to open on a full grid. This is
    // the number the nav filters on: a root with nothing under it does not
    // appear in the menu.
    const tree = await request(app).get('/api/v1/categories').expect(200);
    const roots = tree.body.data;

    expect(roots).toHaveLength(13);

    for (const root of roots) {
      expect(root.productCount, `products under ${root.slug}`).toBeGreaterThanOrEqual(3);
      expect(root.children.length).toBeGreaterThanOrEqual(5);

      // Every child a shopper can see in the menu has something behind it.
      // Pets sits at three: its food shelves are empty because no photo we
      // could stand behind showed pet food, and a wrong photo is worse than a
      // missing product. They come back when real shots do.
      const shelves = root.children.filter((child) => child.productCount > 0);
      expect(shelves.length, `shelves under ${root.slug}`).toBeGreaterThanOrEqual(3);
    }

    // The homepage is the admin's shelf rows, resolved by the server. A data
    // change once emptied it silently, so the shelves are asserted here: the
    // five he approved, active, in his order, each with something in it.
    const shelves = await request(app).get('/api/v1/merch').expect(200);
    const rows = shelves.body.data;

    expect(rows.map((row) => row.key)).toEqual([
      'new-arrivals',
      'shop-by-category',
      'stores',
      'biggest-discounts',
      'discounts',
    ]);

    for (const row of rows) {
      const filled =
        (row.products || []).length + (row.stores || []).length + (row.categories || []).length;
      expect(filled, `content in ${row.key}`).toBeGreaterThan(1);
    }

    // الشارع: one door per shop, and every door has a real product with a real
    // photo behind it. No shop repeats, no door opens on a stock image.
    const street = await request(app).get('/api/v1/merch/street').expect(200);
    const doors = street.body.data;

    expect(doors.length).toBeGreaterThanOrEqual(3);

    const doorShops = doors.map((door) => door.store.slug);
    expect(new Set(doorShops).size).toBe(doorShops.length);

    for (const door of doors) {
      expect(door.store.name).toBeTruthy();
      expect(door.product.name.ar || door.product.name.en).toBeTruthy();
      expect(door.product.image.url).toMatch(/^(https:\/\/|\/(img|seed)\/)/);
    }

    // The crossed-out price a discount badge is built from is a real field.
    const discounted = products.filter(
      (product) => product.variants[0].compareAtPrice > product.variants[0].price,
    );

    expect(discounted.length).toBeGreaterThan(0);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'customer@example.com', password: 'Customer12345' })
      .expect(200);
    expect(login.body.data.accessToken).toBeTruthy();

    const store = await request(app).get('/api/v1/stores/dokkan-home').expect(200);
    expect(store.body.data.store.shippingRates.cairo).toBe(3000);
  });

  it('does nothing on a second run', async () => {
    runSeed();
    const second = runSeed();

    expect(second).toMatch(/Already seeded/);
    expect(await User.countDocuments()).toBe(15);
    expect(await Product.countDocuments()).toBe(109);
  });
});
