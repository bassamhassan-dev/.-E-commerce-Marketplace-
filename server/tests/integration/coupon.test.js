import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Coupon } from '../../src/modules/coupon/coupon.model.js';
import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { checkout, readyCustomer, sellerWithProduct } from '../helpers/checkout.js';
import { createAdmin } from '../helpers/seller.js';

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

describe('coupons', () => {
  it('creates a coupon, refuses the same code in another case, and lists it', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    const created = await createCoupon(app, admin.accessToken).expect(201);

    expect(created.body.data.coupon.code).toBe('SAVE10');
    expect(created.body.data.coupon.usedCount).toBe(0);

    const duplicate = await createCoupon(app, admin.accessToken, { code: 'save10' }).expect(409);
    expect(duplicate.body.error.code).toBe('COUPON_CODE_TAKEN');

    const list = await request(app)
      .get('/api/v1/admin/coupons')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(list.body.data.total).toBe(1);
    expect(list.body.data.coupons[0].code).toBe('SAVE10');
  });

  it('refuses a percentage above 100, a fixed discount above the minimum, and a bad window', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    const overHundred = await createCoupon(app, admin.accessToken, { value: 101 }).expect(422);
    expect(overHundred.body.error.code).toBe('VALIDATION_ERROR');

    const aboveMinimum = await createCoupon(app, admin.accessToken, {
      type: 'fixed',
      value: 50_000,
      minOrderTotal: 10_000,
    }).expect(422);
    expect(aboveMinimum.body.error.code).toBe('VALIDATION_ERROR');

    const backwards = await createCoupon(app, admin.accessToken, {
      startsAt: new Date(Date.now() + HOUR).toISOString(),
      expiresAt: new Date(Date.now() - HOUR).toISOString(),
    }).expect(422);
    expect(backwards.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('is the admin\'s to write, not the seller\'s', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer);

    const refused = await createCoupon(app, seller.seller.accessToken).expect(403);
    expect(refused.body.error.code).toBe('ROLE_FORBIDDEN');
  });

  it('takes the discount off what the buyer pays, and commissions the paid amount', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer, { price: 100_000 });
    const admin = await createAdmin(app);
    await createCoupon(app, admin.accessToken).expect(201);

    const buyer = await readyCustomer(app, seller);

    const quoted = await request(app)
      .post('/api/v1/coupons/quote')
      .set(authHeader(buyer.accessToken))
      .send({ code: 'save10' })
      .expect(200);

    expect(quoted.body.data.coupon.discount.amount).toBe(10_000);

    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      couponCode: 'save10',
    }).expect(201);

    const orderId = placed.body.data.order.id ?? placed.body.data.order.order?.id;
    const order = await Order.findById(orderId);
    const storeOrder = await SellerOrder.findOne({ order: order._id });

    expect(order.subtotal).toBe(100_000);
    expect(order.couponCode).toBe('SAVE10');
    expect(order.couponDiscount).toBe(10_000);
    // 100,000 goods - 10,000 coupon + 5,000 shipping to Cairo.
    expect(order.grandTotal).toBe(95_000);

    expect(storeOrder.subtotal).toBe(90_000);
    expect(storeOrder.discountMinor).toBe(10_000);
    expect(storeOrder.commissionBase).toBe(90_000);
    expect(storeOrder.commissionAmount).toBe(
      Math.round((90_000 * storeOrder.commissionRateBps) / 10_000),
    );

    const coupon = await Coupon.findOne({ code: 'SAVE10' });
    expect(coupon.usedCount).toBe(1);
  });

  it('refuses the code below the minimum, when switched off, when expired, and on a second use', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer, { price: 100_000 });
    const admin = await createAdmin(app);

    await createCoupon(app, admin.accessToken, {
      code: 'BIGORDER',
      minOrderTotal: 200_000,
    }).expect(201);
    await createCoupon(app, admin.accessToken, { code: 'OFFNOW', active: false }).expect(201);
    await createCoupon(app, admin.accessToken, {
      code: 'GONE',
      startsAt: new Date(Date.now() - 48 * HOUR).toISOString(),
      expiresAt: new Date(Date.now() - 24 * HOUR).toISOString(),
    }).expect(201);

    const buyer = await readyCustomer(app, seller);

    const quote = (code) =>
      request(app)
        .post('/api/v1/coupons/quote')
        .set(authHeader(buyer.accessToken))
        .send({ code });

    expect((await quote('BIGORDER').expect(409)).body.error.code).toBe('COUPON_MIN_ORDER');
    expect((await quote('OFFNOW').expect(409)).body.error.code).toBe('COUPON_INACTIVE');
    expect((await quote('GONE').expect(409)).body.error.code).toBe('COUPON_EXPIRED');
    expect((await quote('NOSUCHCODE').expect(404)).body.error.code).toBe('COUPON_INVALID');

    await createCoupon(app, admin.accessToken, { code: 'ONCEONLY', perUserLimit: 1 }).expect(201);

    await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      couponCode: 'ONCEONLY',
    }).expect(201);

    // Same buyer, a second cart: the coupon is spent for them.
    await request(app)
      .post('/api/v1/cart/items')
      .set(authHeader(buyer.accessToken))
      .send({ productId: seller.productId, variantId: seller.variantId, quantity: 1 })
      .expect(201);

    expect((await quote('ONCEONLY').expect(409)).body.error.code).toBe('COUPON_USER_LIMIT');
  });

  it('does not hand out more uses than the shop allowed', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer, { price: 100_000, stock: 10 });
    const admin = await createAdmin(app);

    await createCoupon(app, admin.accessToken, { code: 'LASTONE', usageLimit: 1 }).expect(201);

    const first = await readyCustomer(app, seller);
    await checkout(app, first.accessToken, {
      addressId: first.addressId,
      couponCode: 'LASTONE',
    }).expect(201);

    const second = await readyCustomer(app, seller);
    const refused = await request(app)
      .post('/api/v1/coupons/quote')
      .set(authHeader(second.accessToken))
      .send({ code: 'LASTONE' })
      .expect(409);

    expect(refused.body.error.code).toBe('COUPON_USED_UP');
  });

  it('splits one discount across two stores and still adds up to the discount', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await sellerWithProduct(app, mailer, { price: 33_333 });
    const admin = await createAdmin(app);
    await createCoupon(app, admin.accessToken, { code: 'SPLIT', value: 10 }).expect(201);

    const buyer = await readyCustomer(app, seller);
    await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      couponCode: 'SPLIT',
    }).expect(201);

    const order = await Order.findOne({ customer: buyer.id });
    const storeOrders = await SellerOrder.find({ order: order._id });

    const shares = storeOrders.reduce((total, row) => total + row.discountMinor, 0);
    expect(shares).toBe(order.couponDiscount);
    expect(order.grandTotal).toBe(order.subtotal - order.couponDiscount + order.shippingTotal);
  });
});
