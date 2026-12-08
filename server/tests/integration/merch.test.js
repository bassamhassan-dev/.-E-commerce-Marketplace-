import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { DealBlock } from '../../src/modules/merch/deal-block.model.js';
import { Promo } from '../../src/modules/merch/promo.model.js';
import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addImage, addVariant, createCategory, createProduct } from '../helpers/catalog.js';
import { addToCart, customer } from '../helpers/checkout.js';
import { approvedSeller } from '../helpers/seller.js';

const HOUR = 60 * 60 * 1000;

function promoRow(overrides = {}) {
  return {
    key: 'kitchen',
    placement: 'rail',
    order: 0,
    tone: 'ink',
    image: { url: '/img/hero-home.jpg', alt: 'مطبخ' },
    kicker: { ar: 'المنزل والمطبخ' },
    title: { ar: 'بيتك أهدى وأرتب' },
    ...overrides,
  };
}

let skuCounter = 0;

/** A published product, with a real compareAtPrice only when one is asked for. */
async function publishedProduct(
  app,
  seller,
  categoryId,
  { price = 120_000, compareAtPrice, name } = {},
) {
  const created = await createProduct(
    app,
    seller.accessToken,
    categoryId,
    name ? { name } : {},
  ).expect(201);
  const id = created.body.data.product.id;

  skuCounter += 1;
  await addVariant(app, seller.accessToken, id, {
    sku: `DEAL-${skuCounter}`,
    price,
    ...(compareAtPrice ? { compareAtPrice } : {}),
  }).expect(201);
  await addImage(app, seller.accessToken, id).expect(201);
  await request(app)
    .post(`/api/v1/seller/products/${id}/publish`)
    .set(authHeader(seller.accessToken))
    .expect(200);

  return id;
}

/** A shop with one category and two published products in it. */
async function shop(app, mailer) {
  const { seller, admin } = await approvedSeller(app, mailer);
  const category = await createCategory(app, admin.accessToken);

  return { seller, admin, category };
}

describe('promo cards', () => {
  it('returns the live cards for one slot, in the order the admin set', async () => {
    const { app } = buildTestApp();

    await Promo.create(promoRow({ key: 'b-second', order: 2 }));
    await Promo.create(promoRow({ key: 'a-first', order: 1 }));
    await Promo.create(promoRow({ key: 'z-off', order: 0, isActive: false }));
    await Promo.create(promoRow({ key: 'old', order: 3, endsAt: new Date(Date.now() - HOUR) }));
    await Promo.create(promoRow({ key: 'soon', order: 4, startsAt: new Date(Date.now() + HOUR) }));
    await Promo.create(promoRow({ key: 'merch-only', order: 5, placement: 'merch' }));

    const response = await request(app).get('/api/v1/promos?placement=rail').expect(200);

    expect(response.body.data.map((card) => card.key)).toEqual(['a-first', 'b-second']);
  });

  it('sends only what a card needs to paint itself', async () => {
    const { app } = buildTestApp();

    await Promo.create(
      promoRow({ key: 'kitchen', target: { kind: 'category', slug: 'home-kitchen' } }),
    );

    const response = await request(app).get('/api/v1/promos?placement=rail').expect(200);
    const [card] = response.body.data;

    expect(card.target).toEqual({ kind: 'category', slug: 'home-kitchen', q: null, href: null });
    expect(card.title).toEqual({ ar: 'بيتك أهدى وأرتب', en: null });
    expect(card).not.toHaveProperty('isActive');
    expect(card).not.toHaveProperty('startsAt');
    expect(card).not.toHaveProperty('endsAt');
  });

  it('refuses a link that is not https, at the model', async () => {
    buildTestApp();

    await expect(
      Promo.create(
        promoRow({ key: 'http-link', target: { kind: 'url', href: 'http://shop.test/sale' } }),
      ),
    ).rejects.toThrow(/https/);
    await expect(
      Promo.create(
        promoRow({ key: 'script-link', target: { kind: 'url', href: 'javascript:alert(1)' } }),
      ),
    ).rejects.toThrow(/https/);
    await expect(
      Promo.create(
        promoRow({ key: 'good-link', target: { kind: 'url', href: 'https://shop.test/sale' } }),
      ),
    ).resolves.toBeTruthy();
  });

  it('refuses a card whose window ends before it starts', async () => {
    buildTestApp();

    await expect(
      Promo.create(
        promoRow({
          key: 'backwards',
          startsAt: new Date(Date.now() + HOUR),
          endsAt: new Date(Date.now() - HOUR),
        }),
      ),
    ).rejects.toThrow(/end before it starts/);
  });
});

describe('merch shelves', () => {
  it('resolves a shelf rule against the live catalogue, discount per row', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, { price: 120_000, compareAtPrice: 165_000 });
    await publishedProduct(app, seller, category.id, { price: 90_000 });
    // A draft never reaches the shop window.
    await createProduct(app, seller.accessToken, category.id).expect(201);

    await DealBlock.create({
      key: 'electronics-shelf',
      order: 1,
      title: { ar: 'إلكترونيات مختارة' },
      source: 'query',
      query: { categorySlug: category.slug, limit: 6 },
    });

    const response = await request(app).get('/api/v1/merch').expect(200);
    const [section] = response.body.data;

    expect(section.key).toBe('electronics-shelf');
    expect(section.products).toHaveLength(2);

    const discounted = section.products.find((product) => product.compareAtPrice !== null);
    expect(discounted.price).toEqual({ amount: 120_000, currency: 'EGP' });
    expect(discounted.compareAtPrice).toEqual({ amount: 165_000, currency: 'EGP' });
    expect(discounted.discountPercent).toBe(27);

    const plain = section.products.find((product) => product.compareAtPrice === null);
    expect(plain.discountPercent).toBeNull();
    expect(plain.price.amount).toBe(90_000);
  });

  /* A shelf card is a button a shopper taps: the two ids it carries are the
     whole add call. This is the path that used to arrive with neither. */
  it('gives each card the variant it is priced with, and that pair buys a line', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, { price: 120_000 });
    await publishedProduct(app, seller, category.id, { price: 90_000 });

    await DealBlock.create({
      key: 'card-pair',
      order: 1,
      title: { ar: 'عرض' },
      source: 'query',
      query: { categorySlug: category.slug, limit: 6 },
    });

    const response = await request(app).get('/api/v1/merch').expect(200);
    const section = response.body.data.find((row) => row.key === 'card-pair');
    const [card] = section.products;

    expect(card.variantId).toMatch(/^[a-f0-9]{24}$/i);

    const buyer = await customer(app);
    const added = await addToCart(app, buyer.accessToken, {
      productId: card.id,
      variantId: card.variantId,
      quantity: 1,
    }).expect(201);

    expect(added.body.data.cart.items[0].variantId).toBe(card.variantId);
  });

  it('includes the children of a parent category in a shelf on the parent', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, admin } = await approvedSeller(app, mailer);
    const parent = await createCategory(app, admin.accessToken, { name: { ar: 'إلكترونيات' } });
    const child = await createCategory(app, admin.accessToken, {
      name: { ar: 'سماعات' },
      parentId: parent.id,
    });

    await publishedProduct(app, seller, child.id, { price: 100_000 });
    await publishedProduct(app, seller, child.id, { price: 110_000 });

    await DealBlock.create({
      key: 'parent-shelf',
      title: { ar: 'كل الإلكترونيات' },
      source: 'query',
      query: { categorySlug: parent.slug },
    });

    const response = await request(app).get('/api/v1/merch').expect(200);

    expect(response.body.data[0].products).toHaveLength(2);
  });

  it('keeps the admin order for a curated shelf and drops what is not published', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    const first = await publishedProduct(app, seller, category.id);
    const second = await publishedProduct(app, seller, category.id);
    const pulled = await publishedProduct(app, seller, category.id);

    await Product.updateOne({ _id: pulled }, { status: 'draft' });

    await DealBlock.create({
      key: 'curated-shelf',
      title: { ar: 'مختارة' },
      source: 'curated',
      productIds: [second, first, pulled],
    });

    const response = await request(app).get('/api/v1/merch').expect(200);

    expect(response.body.data[0].products.map((product) => product.id)).toEqual([second, first]);
  });

  it('drops a shelf that resolves to fewer than two products', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id);

    await DealBlock.create({
      key: 'lonely-shelf',
      title: { ar: 'رف فاضي' },
      source: 'query',
      query: { categorySlug: category.slug },
    });

    const response = await request(app).get('/api/v1/merch').expect(200);

    expect(response.body.data).toHaveLength(0);
  });

  it('hides an expired shelf and an expired card beside a live one', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id);
    await publishedProduct(app, seller, category.id);

    const expiredCard = await Promo.create(
      promoRow({ key: 'expired-card', placement: 'merch', endsAt: new Date(Date.now() - HOUR) }),
    );
    const liveCard = await Promo.create(promoRow({ key: 'live-card', placement: 'merch' }));

    await DealBlock.create({
      key: 'live-shelf',
      order: 1,
      title: { ar: 'رف شغال' },
      source: 'query',
      query: { categorySlug: category.slug },
      promo: expiredCard._id,
    });

    await DealBlock.create({
      key: 'expired-shelf',
      order: 2,
      title: { ar: 'رف خلص' },
      source: 'query',
      query: { categorySlug: category.slug },
      endsAt: new Date(Date.now() - HOUR),
      promo: liveCard._id,
    });

    const response = await request(app).get('/api/v1/merch').expect(200);

    expect(response.body.data.map((section) => section.key)).toEqual(['live-shelf']);
    expect(response.body.data[0].promo).toBeNull();
  });

  it('lets a shelf pick only products that are actually discounted', async () => {
    const { app, mailer } = buildTestApp();
    const { seller, category } = await shop(app, mailer);

    await publishedProduct(app, seller, category.id, { price: 100_000, compareAtPrice: 200_000 });
    await publishedProduct(app, seller, category.id, { price: 100_000, compareAtPrice: 105_000 });
    await publishedProduct(app, seller, category.id, { price: 100_000 });

    await DealBlock.create({
      key: 'deep-cuts',
      title: { ar: 'خصومات كبيرة' },
      source: 'query',
      query: { categorySlug: category.slug, minDiscountPercent: 40 },
    });

    const response = await request(app).get('/api/v1/merch').expect(200);

    // Only the half-price product clears 40%, so the shelf has one row and is dropped.
    expect(response.body.data).toHaveLength(0);
  });
});
