import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Product } from '../../src/modules/product/product.model.js';
import { ProductVector } from '../../src/modules/search/product-vector.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer, sellerWithProduct } from '../helpers/checkout.js';

const IMAGE = Buffer.alloc(200, 7).toString('base64');
const DESCRIBED = { type: 'headphones', colors: ['black'], material: 'plastic', keywords: ['audio'] };

/** A provider that answers by URL, and counts what it was asked. */
function provider({ describe = DESCRIBED } = {}) {
  const calls = { describe: 0, embed: 0, batch: 0 };

  const fetchImpl = vi.fn(async (url, init) => {
    if (url.includes(':generateContent')) {
      calls.describe += 1;
      return {
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(describe) }] } }] }),
      };
    }
    if (url.includes(':embedContent')) {
      calls.embed += 1;
      return { ok: true, json: async () => ({ embedding: { values: [1, 0] } }) };
    }
    calls.batch += 1;
    const { requests } = JSON.parse(init.body);

    return {
      ok: true,
      json: async () => ({
        embeddings: requests.map((r) => ({
          values: /headphones/i.test(r.content.parts[0].text) ? [1, 0] : [0, 1],
        })),
      }),
    };
  });

  return { fetchImpl, calls };
}

afterEach(() => vi.unstubAllGlobals());

const byImage = (app, token, body = { image: IMAGE }) =>
  request(app).post('/api/v1/search/by-image').set(authHeader(token)).send(body);

async function setup(env, stub) {
  if (stub) vi.stubGlobal('fetch', stub.fetchImpl);
  const { app, mailer } = buildTestApp({ env });
  const first = await sellerWithProduct(app, mailer, { sku: 'A-1' });
  const second = await sellerWithProduct(app, mailer, { sku: 'B-1' });
  await Product.updateOne(
    { _id: second.productId },
    { name: { ar: 'مقلاة', en: 'Frying pan' }, description: { ar: 'مقلاة للطبخ', en: 'Cookware' } },
  );
  const buyer = await customer(app);

  return { app, buyer, first, second };
}

describe('search by photo', () => {
  it('needs a signed-in account', async () => {
    const { app } = await setup({ GEMINI_API_KEY: 'k' }, provider());

    await request(app).post('/api/v1/search/by-image').send({ image: IMAGE }).expect(401);
  });

  it('says so, and calls nothing, when the server has no key', async () => {
    const stub = provider();
    const { app, buyer } = await setup({}, stub);

    const response = await byImage(app, buyer.accessToken).expect(503);

    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
    expect(stub.fetchImpl).not.toHaveBeenCalled();
  });

  it('ranks the catalogue by computed similarity, best first, as whole percentages', async () => {
    const stub = provider();
    const { app, buyer, first, second } = await setup({ GEMINI_API_KEY: 'k' }, stub);

    const response = await byImage(app, buyer.accessToken).expect(200);

    const { described, results } = response.body.data;
    expect(described.type).toBe('headphones');
    expect(results.map((row) => row.product.id)).toEqual([first.productId, second.productId]);
    expect(results.map((row) => row.similarity)).toEqual([100, 0]);
  });

  it('keeps the vectors, so a second search embeds the query only', async () => {
    const stub = provider();
    const { app, buyer } = await setup({ GEMINI_API_KEY: 'k' }, stub);

    await byImage(app, buyer.accessToken).expect(200);
    expect(stub.calls.batch).toBe(1);
    expect(await ProductVector.countDocuments()).toBe(2);

    await byImage(app, buyer.accessToken).expect(200);
    expect(stub.calls.batch).toBe(1);
    expect(stub.calls.embed).toBe(2);
  });

  it('honours the limit, and never lists an unpublished product', async () => {
    const stub = provider();
    const { app, buyer, second } = await setup({ GEMINI_API_KEY: 'k' }, stub);
    await Product.updateOne({ _id: second.productId }, { status: 'draft' });

    const response = await byImage(app, buyer.accessToken, { image: IMAGE, limit: 1 }).expect(200);

    expect(response.body.data.results).toHaveLength(1);
    expect(response.body.data.results[0].product.id).not.toBe(second.productId);
  });

  it('says it cannot compare when no product has a vector yet', async () => {
    const stub = provider();
    const base = stub.fetchImpl;
    stub.fetchImpl = vi.fn(async (url, init) =>
      url.includes('batchEmbedContents') ? { ok: false, status: 500, text: async () => '' } : base(url, init),
    );
    const { app, buyer } = await setup({ GEMINI_API_KEY: 'k' }, stub);

    // A product with no vector has not been compared with anything. Listing it
    // at 0% would be a match claim the search never made.
    const response = await byImage(app, buyer.accessToken).expect(503);

    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
  });

  it('answers with the matches it has when the quota stops the catalogue halfway', async () => {
    const stub = provider();
    const base = stub.fetchImpl;
    let batches = 0;
    stub.fetchImpl = vi.fn(async (url, init) => {
      if (url.includes('batchEmbedContents')) {
        batches += 1;
        if (batches > 1) {
          return {
            ok: false,
            status: 429,
            text: async () =>
              JSON.stringify({
                error: {
                  code: 429,
                  status: 'RESOURCE_EXHAUSTED',
                  message: 'Quota exceeded for metric: embed_content_free_tier_requests',
                },
              }),
          };
        }
      }
      return base(url, init);
    });

    // A budget of one per minute means only the first product gets a vector.
    const { app, buyer, first } = await setup(
      { GEMINI_API_KEY: 'k', AI_EMBED_PER_MINUTE: '1' },
      stub,
    );

    const response = await byImage(app, buyer.accessToken).expect(200);

    expect(response.body.data.results).toHaveLength(1);
    expect(response.body.data.results[0].product.id).toBe(first.productId);
    expect(response.body.data.results[0].similarity).toBe(100);
  });

  it('answers a real search when the deployment pinned an embedding model the provider retired', async () => {
    // The exact refusal Google gives for text-embedding-004 today. The env var
    // is the only thing wrong; the code default is a model that still answers.
    const refusal = JSON.stringify({
      error: {
        code: 404,
        status: 'NOT_FOUND',
        message:
          'models/text-embedding-004 is not found for API version v1beta, or is not supported for embedContent.',
      },
    });
    const base = provider();
    const stub = {
      calls: base.calls,
      fetchImpl: vi.fn(async (url, init) =>
        url.includes('/text-embedding-004:')
          ? { ok: false, status: 404, text: async () => refusal }
          : base.fetchImpl(url, init),
      ),
    };
    const { app, buyer, first } = await setup(
      { GEMINI_API_KEY: 'k', AI_EMBED_MODEL: 'text-embedding-004' },
      stub,
    );

    const response = await byImage(app, buyer.accessToken).expect(200);

    expect(response.body.data.results[0].product.id).toBe(first.productId);
    expect(response.body.data.results[0].similarity).toBe(100);
    // The vectors are kept under the model that made them, so the next search
    // compares two vectors from the same space.
    const stored = await ProductVector.find({}).lean();
    expect(stored).toHaveLength(2);
    expect(stored.every((row) => row.model === 'gemini-embedding-001')).toBe(true);
  });

  it('passes a provider outage on as AI_UNAVAILABLE', async () => {
    const down = { fetchImpl: vi.fn(async () => ({ ok: false, status: 503, text: async () => '' })) };
    const { app, buyer } = await setup({ GEMINI_API_KEY: 'k' }, down);

    const response = await byImage(app, buyer.accessToken).expect(503);

    expect(response.body.error.code).toBe('AI_UNAVAILABLE');
  });

  it('refuses a body that is not an image: too short, not base64, or a type we do not read', async () => {
    const { app, buyer } = await setup({ GEMINI_API_KEY: 'k' }, provider());

    await byImage(app, buyer.accessToken, { image: 'QUJD' }).expect(422);
    await byImage(app, buyer.accessToken, { image: `${IMAGE}!!!` }).expect(422);
    await byImage(app, buyer.accessToken, { image: IMAGE, mimeType: 'image/gif' }).expect(422);
    await byImage(app, buyer.accessToken, { image: IMAGE, limit: 99 }).expect(422);
  });
});
