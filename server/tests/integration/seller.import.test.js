import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { createCategory } from '../helpers/catalog.js';
import { approvedSeller } from '../helpers/seller.js';

const sheet = (text) => Buffer.from(text, 'utf8').toString('base64');

function csv(categoryName) {
  return [
    'name,price,stock,category,notes',
    `"شاحن سريع ٦٥ واط","7,800",5,"${categoryName}","أسود بمنفذين"`,
    '"كابل شحن",,3,,',
  ].join('\n');
}

async function sellerApp() {
  const { app, mailer } = buildTestApp();
  const { seller, admin } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken, {
    name: { ar: 'شواحن', en: 'Chargers' },
  });

  return { app, seller, category };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a seller handing over a sheet', () => {
  it('reads the rows, names the category and says what each row still needs', async () => {
    const { app, seller, category } = await sellerApp();

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet(csv(category.name.ar)) })
      .expect(200);

    const { rows, summary, aiUsed } = response.body.data;

    expect(rows).toHaveLength(2);
    expect(aiUsed).toBe(false);
    expect(rows[0].input.price).toBe(780000);
    expect(rows[0].category.id).toBe(String(category.id));
    expect(rows[0].issues.map((issue) => issue.code)).toEqual(['NO_IMAGE']);
    expect(rows[0].filled.descriptionAr).toContain('شاحن سريع');

    // The second row has no price and no category, and both are said plainly
    // rather than guessed at.
    expect(rows[1].input.price).toBeNull();
    expect(rows[1].category).toBeNull();
    expect(rows[1].issues.map((issue) => issue.code).sort()).toEqual([
      'NO_CATEGORY',
      'NO_IMAGE',
      'NO_PRICE',
    ]);
    expect(summary).toMatchObject({ rows: 2, needImage: 2, needPrice: 1, needCategory: 1 });
  });

  it('creates the rows the seller kept as drafts, not as live products', async () => {
    const { app, seller, category } = await sellerApp();

    const committed = await request(app)
      .post('/api/v1/seller/import/commit')
      .set(authHeader(seller.accessToken))
      .send({
        rows: [
          {
            rowNumber: 2,
            nameAr: 'شاحن سريع ٦٥ واط',
            nameEn: 'Fast charger 65W',
            descriptionAr: 'شاحن سريع بمنفذين\n\nأهم المميزات:\n• منفذين',
            categoryId: category.id,
            price: 780000,
            stock: 5,
          },
        ],
      })
      .expect(200);

    expect(committed.body.data.created).toHaveLength(1);
    expect(committed.body.data.failed).toEqual([]);

    const list = await request(app)
      .get('/api/v1/seller/products')
      .set(authHeader(seller.accessToken))
      .expect(200);

    const items = list.body.data.items ?? list.body.data;
    expect(items[0].status).toBe('draft');
    expect(items[0].name.ar).toBe('شاحن سريع ٦٥ واط');
  });

  it('fills the fixed template when the writing service answers', async () => {
    const answer = {
      rows: [
        {
          nameEn: 'Fast charger 65W',
          summaryAr: 'شاحن سريع بمنفذين.',
          summaryEn: 'A fast charger with two ports.',
          featuresAr: ['منفذين للشحن', 'كيبل مرفق', 'حجم صغير'],
          featuresEn: ['Two ports', 'Cable included', 'Small body'],
          suitsForAr: 'الموبايل واللابتوب',
          suitsForEn: 'Phones and laptops',
          attributes: [{ nameAr: 'اللون', nameEn: 'Colour', valueAr: 'أسود', valueEn: 'Black' }],
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }),
      })),
    );

    const { app, mailer } = buildTestApp({ env: { GEMINI_API_KEY: 'test-key' } });
    const { seller, admin } = await approvedSeller(app, mailer);
    const category = await createCategory(app, admin.accessToken, {
      name: { ar: 'شواحن', en: 'Chargers' },
    });

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet(csv(category.name.ar)) })
      .expect(200);

    const row = response.body.data.rows[0];

    // The same slots in the same order, every time: that is what makes it a
    // template rather than a paragraph the model invented.
    expect(row.filled.descriptionAr).toContain('أهم المميزات:');
    expect(row.filled.descriptionAr).toContain('مناسب لـ: الموبايل واللابتوب');
    expect(row.filled.descriptionEn).toContain('Key features:');
    expect(row.filled.nameEn).toBe('Fast charger 65W');
    expect(row.filled.attributes[0].valueAr).toBe('أسود');
  });

  it('refuses a sheet with no name column instead of importing nothing quietly', async () => {
    const { app, seller } = await sellerApp();

    const refused = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet('price,stock\n7800,5\n') })
      .expect(422);

    expect(refused.body.error.code).toBe('NO_NAME_COLUMN');
  });
});
