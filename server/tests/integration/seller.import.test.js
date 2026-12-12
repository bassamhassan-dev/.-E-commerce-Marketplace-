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

/** A provider that answers only small calls, and times out on big ones. */
function providerThatTimesOutOver(limit) {
  const calls = [];

  const fetchImpl = vi.fn(async (url, options) => {
    const prompt = JSON.parse(options.body).contents[0].parts[0].text;
    const payload = JSON.parse(prompt.slice(prompt.lastIndexOf('{"categories"')));
    calls.push(payload.rows.length);

    if (payload.rows.length > limit) {
      const error = new Error('This operation was aborted');
      error.name = 'AbortError';
      throw error;
    }

    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rows: payload.rows.map(() => ({
                      nameEn: 'Filled',
                      summaryAr: 'وصف قصير من الكتابة الآلية.',
                      featuresAr: ['ميزة'],
                    })),
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  });

  return { fetchImpl, calls };
}

async function aiSellerApp(fetchImpl) {
  vi.stubGlobal('fetch', fetchImpl);

  const { app, mailer } = buildTestApp({ env: { GEMINI_API_KEY: 'test-key' } });
  const { seller, admin } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken, {
    name: { ar: 'شواحن', en: 'Chargers' },
  });

  return { app, seller, admin, category };
}

describe('a sheet the writing service could not finish', () => {
  it('keeps the rows it filled and retries a timed-out chunk in halves', async () => {
    const { fetchImpl, calls } = providerThatTimesOutOver(2);
    const { app, seller } = await aiSellerApp(fetchImpl);

    // Five rows: the four-row chunk times out on every model in the chain, then
    // each two-row half answers on the first one.
    const csvText = [
      'name,price,stock,category',
      ...Array.from({ length: 5 }, (_, i) => `"منتج ${i + 1}",100,3,شواحن`),
    ].join('\n');

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet(csvText) })
      .expect(200);

    const { rows, summary, aiUsed } = response.body.data;

    expect(calls).toEqual([4, 4, 4, 2, 2, 1]);
    expect(aiUsed).toBe(true);
    expect(rows.every((row) => row.aiStatus === 'filled')).toBe(true);
    expect(summary.aiFailed).toBe(0);
  });

  it('names the rows a chunk lost instead of blaming the service', async () => {
    const { fetchImpl } = providerThatTimesOutOver(0);
    const { app, seller } = await aiSellerApp(fetchImpl);

    const csvText = [
      'name,price,stock,category',
      ...Array.from({ length: 3 }, (_, i) => `"منتج ${i + 1}",100,3,شواحن`),
    ].join('\n');

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet(csvText) })
      .expect(200);

    const { rows, summary, aiUsed } = response.body.data;

    expect(rows.map((row) => row.aiStatus)).toEqual(['AI_TIMEOUT', 'AI_TIMEOUT', 'AI_TIMEOUT']);
    expect(summary.aiFailed).toBe(3);
    // Nothing was written, so the screen must not claim the AI worked.
    expect(aiUsed).toBe(false);
    // A timeout is not the service being unavailable.
    expect(rows.some((row) => row.aiStatus === 'AI_UNAVAILABLE')).toBe(false);
  });
});

describe('what the model fills and what it may not', () => {
  it('gives a blank category the one the model chose, and ignores an id that is not in the shop', async () => {
    const answer = (categoryId) => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rows: [
                      { nameEn: 'Charger', summaryAr: 'شاحن.', categoryId },
                      { nameEn: 'Cable', summaryAr: 'كابل.', categoryId },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    let chosen = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => answer(chosen)),
    );

    const { app, mailer } = buildTestApp({ env: { GEMINI_API_KEY: 'test-key' } });
    const { seller, admin } = await approvedSeller(app, mailer);
    const category = await createCategory(app, admin.accessToken, {
      name: { ar: 'شواحن', en: 'Chargers' },
    });
    chosen = String(category.id);

    const first = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet('name,price,stock\n"شاحن سريع",100,3\n') })
      .expect(200);

    expect(first.body.data.rows[0].category.id).toBe(String(category.id));

    chosen = '6b1a719b0b3355c841f72131';
    const second = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet('name,price,stock\n"شاحن سريع",100,3\n') })
      .expect(200);

    expect(second.body.data.rows[0].category).toBeNull();
  });

  it('keeps the seller\'s own description and returns the AI text as a suggestion', async () => {
    const { fetchImpl } = providerThatTimesOutOver(99);
    const { app, seller } = await aiSellerApp(fetchImpl);

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({
        fileName: 'stock.csv',
        content: sheet('name,price,stock,category,description\n"شاحن سريع",100,3,شواحن,"شاحن بمنفذين من عندنا"\n'),
      })
      .expect(200);

    const row = response.body.data.rows[0];

    expect(row.filled.descriptionAr).toBe('شاحن بمنفذين من عندنا');
    expect(row.filled.aiDescriptionAr).toContain('أهم المميزات');
  });

  it('leaves a price or a discount claim out of what it saves', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rows: [
                      {
                        nameEn: 'Shirt',
                        summaryAr: 'قميص قطني. سعره 110 جنيه بعد الخصم.',
                        summaryEn: 'A cotton shirt. Now 20% off.',
                        featuresAr: ['خصم 50%', 'قطن 100%'],
                        featuresEn: ['50% off', '100% cotton'],
                        suitsForAr: 'الرجال',
                        suitsForEn: 'Men',
                        attributes: [
                          { nameAr: 'اللون', valueAr: 'أبيض' },
                          { nameAr: 'السعر', valueAr: '110 جنيه' },
                        ],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    }));
    const { app, seller } = await aiSellerApp(fetchImpl);

    const response = await request(app)
      .post('/api/v1/seller/import/preview')
      .set(authHeader(seller.accessToken))
      .send({ fileName: 'stock.csv', content: sheet('name,price,stock,category\n"قميص قطن",399,3,شواحن\n') })
      .expect(200);

    const row = response.body.data.rows[0];

    expect(row.filled.descriptionAr).not.toContain('خصم');
    expect(row.filled.descriptionAr).not.toContain('110');
    expect(row.filled.descriptionAr).toContain('قطن 100%');
    expect(row.filled.descriptionEn).not.toContain('20%');
    expect(row.filled.descriptionEn).toContain('100% cotton');
    expect(row.filled.attributes).toEqual([{ nameAr: 'اللون', nameEn: '', valueAr: 'أبيض', valueEn: '' }]);
  });

  it('stores the attributes the seller reviewed on the variant', async () => {
    const { app, seller, category } = await sellerApp();

    const committed = await request(app)
      .post('/api/v1/seller/import/commit')
      .set(authHeader(seller.accessToken))
      .send({
        rows: [
          {
            rowNumber: 2,
            nameAr: 'شاحن سريع',
            descriptionAr: 'شاحن سريع بمنفذين',
            categoryId: category.id,
            price: 780000,
            stock: 5,
            attributes: { 'اللون': 'أسود', 'المنافذ': '2' },
          },
        ],
      })
      .expect(200);

    const productId = committed.body.data.created[0].productId;
    const product = await request(app)
      .get(`/api/v1/seller/products/${productId}`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    const stored = product.body.data.product ?? product.body.data;
    expect(stored.variants[0].attributes).toEqual({ 'اللون': 'أسود', 'المنافذ': '2' });
  });
});
