import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { approvedSeller, createAdmin } from '../helpers/seller.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const admin = await createAdmin(app);

  return { app, mailer, admin };
}

describe('categories', () => {
  it('builds a three-level tree and shows it nested to the public', async () => {
    const { app, admin } = await setup();

    const root = await createCategory(app, admin.accessToken);
    const audio = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: root.id,
    });
    const headphones = await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات', en: 'Headphones' },
      parentId: audio.id,
    });

    expect(headphones.depth).toBe(2);
    expect(headphones.ancestors).toEqual([root.id, audio.id]);

    const tree = await request(app).get('/api/v1/categories').expect(200);

    expect(tree.body.data).toHaveLength(1);
    expect(tree.body.data[0].children[0].children[0].slug).toBe('headphones');
  });

  it('refuses a fourth level', async () => {
    const { app, admin } = await setup();

    const root = await createCategory(app, admin.accessToken);
    const second = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: root.id,
    });
    const third = await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات', en: 'Headphones' },
      parentId: second.id,
    });

    const response = await request(app)
      .post('/api/v1/admin/categories')
      .set(authHeader(admin.accessToken))
      .send({ name: { ar: 'لاسلكي', en: 'Wireless' }, parentId: third.id })
      .expect(409);

    expect(response.body.error.code).toBe('CATEGORY_DEPTH_EXCEEDED');
  });

  it('moves a category and rewrites the path of its whole subtree', async () => {
    const { app, admin } = await setup();

    const electronics = await createCategory(app, admin.accessToken);
    const other = await createCategory(app, admin.accessToken, {
      name: { ar: 'منزل', en: 'Home' },
    });
    const audio = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: electronics.id,
    });
    const headphones = await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات', en: 'Headphones' },
      parentId: audio.id,
    });

    await request(app)
      .patch(`/api/v1/admin/categories/${audio.id}`)
      .set(authHeader(admin.accessToken))
      .send({ parentId: other.id })
      .expect(200);

    const moved = await request(app).get(`/api/v1/categories/${audio.slug}`).expect(200);
    expect(moved.body.data.category.parentId).toBe(other.id);

    const child = await request(app).get(`/api/v1/categories/${headphones.slug}`).expect(200);
    expect(child.body.data.category.ancestors).toEqual([other.id, audio.id]);
  });

  it('refuses to move a category under its own child', async () => {
    const { app, admin } = await setup();

    const root = await createCategory(app, admin.accessToken);
    const child = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: root.id,
    });

    const response = await request(app)
      .patch(`/api/v1/admin/categories/${root.id}`)
      .set(authHeader(admin.accessToken))
      .send({ parentId: child.id })
      .expect(409);

    expect(response.body.error.code).toBe('CATEGORY_MOVE_NOT_ALLOWED');
  });

  it('refuses a move that would push a subcategory past the third level', async () => {
    const { app, admin } = await setup();

    const root = await createCategory(app, admin.accessToken);
    const audio = await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: root.id,
    });
    await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات', en: 'Headphones' },
      parentId: audio.id,
    });

    const deepRoot = await createCategory(app, admin.accessToken, {
      name: { ar: 'منزل', en: 'Home' },
    });
    const deepChild = await createCategory(app, admin.accessToken, {
      name: { ar: 'مطبخ', en: 'Kitchen' },
      parentId: deepRoot.id,
    });

    const response = await request(app)
      .patch(`/api/v1/admin/categories/${root.id}`)
      .set(authHeader(admin.accessToken))
      .send({ parentId: deepChild.id })
      .expect(409);

    expect(response.body.error.code).toBe('CATEGORY_DEPTH_EXCEEDED');
  });

  it('refuses to delete a category that still has children', async () => {
    const { app, admin } = await setup();

    const root = await createCategory(app, admin.accessToken);
    await createCategory(app, admin.accessToken, {
      name: { ar: 'صوتيات', en: 'Audio' },
      parentId: root.id,
    });

    const response = await request(app)
      .delete(`/api/v1/admin/categories/${root.id}`)
      .set(authHeader(admin.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('CATEGORY_HAS_CHILDREN');
  });

  it('refuses to delete a category that still has products', async () => {
    const { app, mailer, admin } = await setup();
    const { seller } = await approvedSeller(app, mailer);
    const category = await createCategory(app, admin.accessToken);

    await createProduct(app, seller.accessToken, category.id).expect(201);

    const response = await request(app)
      .delete(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .expect(409);

    expect(response.body.error.code).toBe('CATEGORY_HAS_PRODUCTS');
  });

  it('hides an inactive category from the public tree and from its page', async () => {
    const { app, admin } = await setup();
    const category = await createCategory(app, admin.accessToken);

    await request(app)
      .patch(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .send({ isActive: false })
      .expect(200);

    const tree = await request(app).get('/api/v1/categories').expect(200);
    expect(tree.body.data).toHaveLength(0);

    await request(app).get(`/api/v1/categories/${category.slug}`).expect(404);

    const adminList = await request(app)
      .get('/api/v1/admin/categories')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(adminList.body.data).toHaveLength(1);
  });

  it('keeps categories admin-only', async () => {
    const { app, mailer } = await setup();
    const { seller } = await approvedSeller(app, mailer);

    await request(app)
      .post('/api/v1/admin/categories')
      .set(authHeader(seller.accessToken))
      .send({ name: { ar: 'إلكترونيات', en: 'Electronics' } })
      .expect(403);
  });

  it('writes one audit entry per admin change', async () => {
    const { app, admin } = await setup();

    const category = await createCategory(app, admin.accessToken);
    await request(app)
      .patch(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .send({ name: { ar: 'إلكترونيات وأجهزة', en: 'Electronics' } })
      .expect(200);
    await request(app)
      .delete(`/api/v1/admin/categories/${category.id}`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    const entries = await AuditLog.find({ resourceType: 'Category' }).sort({ createdAt: 1 });

    expect(entries.map((entry) => entry.action)).toEqual([
      'category.create',
      'category.update',
      'category.delete',
    ]);
    expect(entries.every((entry) => entry.actorRole === 'admin')).toBe(true);
  });
});

describe('category product counts', () => {
  it('counts published products in the whole subtree, and nothing else', async () => {
    const { app, mailer, admin } = await setup();
    const { seller } = await approvedSeller(app, mailer);

    const parent = await createCategory(app, admin.accessToken, { name: { ar: 'إلكترونيات' } });
    const child = await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات' },
      parentId: parent.id,
    });

    // Two published products under the child, one draft that must not count.
    for (const sku of ['COUNT-ONE', 'COUNT-TWO']) {
      const created = await createProduct(app, seller.accessToken, child.id).expect(201);
      const id = created.body.data.product.id;

      await addVariant(app, seller.accessToken, id, { sku, price: 90_000 }).expect(201);
      await addImage(app, seller.accessToken, id).expect(201);
      await request(app)
        .post(`/api/v1/seller/products/${id}/publish`)
        .set(authHeader(seller.accessToken))
        .expect(200);
    }

    await createProduct(app, seller.accessToken, child.id).expect(201);

    const tree = await request(app).get('/api/v1/categories').expect(200);
    const root = tree.body.data.find((node) => node.id === parent.id);
    const leaf = root.children.find((node) => node.id === child.id);

    expect(root.productCount).toBe(2);
    expect(leaf.productCount).toBe(2);
    expect(root.children[0].productCount).toBe(2);
  });

  it('reports zero for a category nobody can buy anything in', async () => {
    const { app, admin } = await setup();

    await createCategory(app, admin.accessToken, { name: { ar: 'أقسام فاضية' } });

    const tree = await request(app).get('/api/v1/categories').expect(200);

    expect(tree.body.data).toHaveLength(1);
    expect(tree.body.data[0].productCount).toBe(0);
  });
});
