import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { Shipment } from '../../src/modules/order/shipment.model.js';
import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { createAdmin } from '../helpers/seller.js';
import { authHeader } from '../helpers/auth.js';
import {
  addToCart,
  checkout,
  customer,
  readyCustomer,
  sellerWithProduct,
  setShippingRates,
} from '../helpers/checkout.js';

function quote(app, accessToken, body = { governorate: 'cairo' }) {
  return request(app).post('/api/v1/orders/quote').set(authHeader(accessToken)).send(body);
}

describe('cart quote', () => {
  it('prices a cart for a governorate without creating an order', async () => {
    const { app, mailer } = buildTestApp();
    const first = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const second = await sellerWithProduct(app, mailer, { price: 50_000, stock: 8 });
    const buyer = await customer(app);

    await addToCart(app, buyer.accessToken, {
      productId: first.productId,
      variantId: first.variantId,
      quantity: 1,
    }).expect(201);
    await addToCart(app, buyer.accessToken, {
      productId: second.productId,
      variantId: second.variantId,
      quantity: 2,
    }).expect(201);

    const response = await quote(app, buyer.accessToken).expect(200);
    const priced = response.body.data.quote;

    expect(priced.governorate).toBe('cairo');
    expect(priced.itemCount).toBe(3);
    expect(priced.subtotal).toEqual({ amount: 200_000, currency: 'EGP' });
    expect(priced.shippingTotal).toEqual({ amount: 10_000, currency: 'EGP' });
    expect(priced.grandTotal).toEqual({ amount: 210_000, currency: 'EGP' });
    expect(priced.unavailable).toEqual([]);

    expect(priced.stores).toHaveLength(2);
    expect(priced.stores[0].store.id).toBe(String(first.storeId));

    /* Each group names the store whose lines it holds. It used to carry
       {ar: null, en: null} - a store's name is one string - so the buyer's
       summary showed the same fallback name on every seller's section. */
    expect(priced.stores[0].store.name).toBe(first.store.name);
    expect(priced.stores[1].store.name).toBe(second.store.name);
    expect(priced.stores.every((group) => typeof group.store.name === 'string')).toBe(true);
    expect(priced.stores[0].subtotal).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(priced.stores[0].shippingFee).toEqual({ amount: 5_000, currency: 'EGP' });
    expect(priced.stores[0].items[0]).toMatchObject({
      productId: String(first.productId),
      variantId: String(first.variantId),
      quantity: 1,
      unitPrice: { amount: 100_000, currency: 'EGP' },
      lineTotal: { amount: 100_000, currency: 'EGP' },
    });
    expect(priced.stores[1].subtotal).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(priced.stores[1].items[0].lineTotal).toEqual({ amount: 100_000, currency: 'EGP' });

    // A quote reads; it does not write.
    expect(await Order.countDocuments()).toBe(0);
    expect(await SellerOrder.countDocuments()).toBe(0);
    expect(await Shipment.countDocuments()).toBe(0);
    expect((await Product.findById(first.productId)).variants[0].stock).toBe(5);
    const cart = await request(app)
      .get('/api/v1/cart')
      .set(authHeader(buyer.accessToken))
      .expect(200);
    expect(cart.body.data.cart.items).toHaveLength(2);
  });

  it('agrees with the checkout to the piaster', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 95_000, stock: 5 });
    const buyer = await readyCustomer(app, store, { governorate: 'giza' });

    const priced = (await quote(app, buyer.accessToken, { governorate: 'giza' }).expect(200)).body
      .data.quote;
    const placed = await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(
      201,
    );

    expect(priced.subtotal).toEqual(placed.body.data.order.subtotal);
    expect(priced.shippingTotal).toEqual(placed.body.data.order.shippingTotal);
    expect(priced.grandTotal).toEqual(placed.body.data.order.grandTotal);
    expect(priced.shippingTotal).toEqual({ amount: 6_000, currency: 'EGP' });
  });

  it('reports the lines it cannot price, and the checkout still refuses them', async () => {
    const { app, mailer } = buildTestApp();
    const gone = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const fine = await sellerWithProduct(app, mailer, { price: 50_000, stock: 5 });
    const buyer = await customer(app);

    await addToCart(app, buyer.accessToken, {
      productId: gone.productId,
      variantId: gone.variantId,
    }).expect(201);
    await addToCart(app, buyer.accessToken, {
      productId: fine.productId,
      variantId: fine.variantId,
    }).expect(201);

    await Product.updateOne({ _id: gone.productId }, { $set: { 'variants.0.stock': 0 } });

    const response = await quote(app, buyer.accessToken).expect(200);
    const priced = response.body.data.quote;

    expect(priced.unavailable).toHaveLength(1);
    expect(priced.unavailable[0]).toMatchObject({
      productId: String(gone.productId),
      variantId: String(gone.variantId),
    });
    expect(priced.unavailable[0].message).toContain('stock');
    expect(priced.stores).toHaveLength(1);
    expect(priced.itemCount).toBe(1);
    expect(priced.grandTotal).toEqual({ amount: 55_000, currency: 'EGP' });

    const address = await request(app)
      .post('/api/v1/addresses')
      .set(authHeader(buyer.accessToken))
      .send({
        recipientName: 'Bassam Hassan',
        phone: '01012345678',
        governorate: 'cairo',
        city: 'Nasr City',
        street: 'Abbas El Akkad',
        building: '12',
      })
      .expect(201);

    const refused = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
    }).expect(409);
    expect(refused.body.error.code).toBe('PRODUCT_UNAVAILABLE');
  });

  it('refuses a governorate the store does not ship to, exactly as the checkout does', async () => {
    const { app, mailer } = buildTestApp();
    const store = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await readyCustomer(app, store);

    await setShippingRates(app, store.seller.accessToken, { giza: 6000 }).expect(200);

    const response = await quote(app, buyer.accessToken, { governorate: 'cairo' }).expect(409);
    expect(response.body.error.code).toBe('SHIPPING_NOT_AVAILABLE');
  });

  it('refuses an empty cart and an unknown governorate', async () => {
    const { app, mailer } = buildTestApp();
    const buyer = await customer(app);

    const empty = await quote(app, buyer.accessToken).expect(409);
    expect(empty.body.error.code).toBe('CART_EMPTY');

    const store = await sellerWithProduct(app, mailer, { price: 100_000 });
    await addToCart(app, buyer.accessToken, {
      productId: store.productId,
      variantId: store.variantId,
    }).expect(201);

    const invalid = await quote(app, buyer.accessToken, { governorate: 'atlantis' }).expect(422);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('keeps the quote behind sign-in, like the checkout', async () => {
    const { app } = buildTestApp();

    await request(app).post('/api/v1/orders/quote').send({ governorate: 'cairo' }).expect(401);
  });

  it('serves the governorates in both languages, from the list the addresses use', async () => {
    const { app } = buildTestApp();

    const response = await request(app).get('/api/v1/governorates').expect(200);
    const { governorates } = response.body.data;

    expect(governorates).toHaveLength(27);
    expect(governorates[0]).toEqual({ code: 'cairo', name: { ar: 'القاهرة', en: 'Cairo' } });
    expect(governorates.map((item) => item.code)).toContain('alexandria');
  });
});

describe('cart quote with a coupon', () => {
  const HOUR = 60 * 60 * 1000;

  function createCoupon(app, accessToken, overrides = {}) {
    return request(app)
      .post('/api/v1/admin/coupons')
      .set(authHeader(accessToken))
      .send({
        code: 'SAVE10',
        type: 'percentage',
        value: 10,
        minOrderTotal: 0,
        startsAt: new Date(Date.now() - HOUR).toISOString(),
        expiresAt: new Date(Date.now() + 24 * HOUR).toISOString(),
        usageLimit: null,
        perUserLimit: 1,
        active: true,
        ...overrides,
      });
  }

  /* The defect this covers: the page subtracted the coupon from the money
     object itself, which is NaN, and printed the total as ٠ while the lines
     above it added up. The quote has to carry the discount and the net total,
     so the page has nothing of its own to work out. */
  it('prices the code with the cart, so the shown total is the charged total', async () => {
    const { app, mailer } = buildTestApp();
    const admin = await createAdmin(app);
    await createCoupon(app, admin.accessToken).expect(201);

    const shop = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await customer(app);
    await addToCart(app, buyer.accessToken, {
      productId: shop.productId,
      variantId: shop.variantId,
      quantity: 1,
    }).expect(201);

    const priced = (await quote(app, buyer.accessToken).expect(200)).body.data.quote;
    expect(priced.subtotal).toEqual({ amount: 100_000, currency: 'EGP' });
    expect(priced.shippingTotal).toEqual({ amount: 5_000, currency: 'EGP' });
    expect(priced.discount).toEqual({ amount: 0, currency: 'EGP' });
    expect(priced.coupon).toBeNull();
    expect(priced.grandTotal).toEqual({ amount: 105_000, currency: 'EGP' });

    const withCode = (
      await quote(app, buyer.accessToken, { governorate: 'cairo', couponCode: 'save10' }).expect(200)
    ).body.data.quote;

    expect(withCode.coupon).toMatchObject({ code: 'SAVE10' });
    expect(withCode.discount).toEqual({ amount: 10_000, currency: 'EGP' });
    expect(withCode.grandTotal).toEqual({ amount: 95_000, currency: 'EGP' });
    // The quote never spends the code.
    expect(withCode.grandTotal.amount).toBe(
      withCode.subtotal.amount + withCode.shippingTotal.amount - withCode.discount.amount,
    );
  });

  it('still prices the cart when the code is not usable, and says why', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
    const buyer = await customer(app);
    await addToCart(app, buyer.accessToken, {
      productId: shop.productId,
      variantId: shop.variantId,
      quantity: 1,
    }).expect(201);

    const priced = (
      await quote(app, buyer.accessToken, { governorate: 'cairo', couponCode: 'NOPE' }).expect(200)
    ).body.data.quote;

    expect(priced.couponError).toBe('COUPON_INVALID');
    expect(priced.coupon).toBeNull();
    expect(priced.discount).toEqual({ amount: 0, currency: 'EGP' });
    expect(priced.grandTotal).toEqual({ amount: 105_000, currency: 'EGP' });
  });
});
