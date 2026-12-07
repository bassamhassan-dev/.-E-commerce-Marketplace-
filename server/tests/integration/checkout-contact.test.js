import { describe, expect, it } from 'vitest';

import { Order } from '../../src/modules/order/order.model.js';
import { SellerOrder } from '../../src/modules/order/seller-order.model.js';
import { buildTestApp } from '../helpers/app.js';
import {
  addToCart,
  checkout,
  createAddress,
  customer,
  readyCustomer,
  sellerWithProduct,
} from '../helpers/checkout.js';

describe('checkout contact details', () => {
  it('requires the courier phone and keeps it on the order and the seller order', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      contactPhone: '+20 100 987 6543',
    }).expect(201);

    const { order } = placed.body.data;

    // Stored in one local form, so two spellings of the same number are the same
    // number.
    expect(order.contactPhone).toBe('01009876543');
    expect(order.sellers[0].contactPhone).toBe('01009876543');

    const stored = await Order.findById(order.id);
    expect(stored.contactPhone).toBe('01009876543');

    const sellerOrder = await SellerOrder.findOne({ order: stored._id });
    expect(sellerOrder.contactPhone).toBe('01009876543');
  });

  it('keeps the address phone as the delivery contact when the courier phone differs', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      contactPhone: '01112223344',
    }).expect(201);

    const { order } = placed.body.data;

    expect(order.address.phone).toBe('01012345678');
    expect(order.contactPhone).toBe('01112223344');
    expect(order.sellers[0].shippingAddress.phone).toBe('01012345678');
  });

  it('refuses a checkout with no courier phone', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    const response = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
      contactPhone: undefined,
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await Order.countDocuments()).toBe(0);
  });

  it('refuses a phone that is not an Egyptian mobile', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyer = await readyCustomer(app, shop);

    for (const contactPhone of ['123456', '0223456789', '+966501234567', 'not a number']) {
      const response = await checkout(app, buyer.accessToken, {
        addressId: buyer.addressId,
        contactPhone,
      }).expect(422);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }

    expect(await Order.countDocuments()).toBe(0);
  });

  it('takes the email from the signed-in account, never from the request body', async () => {
    const { app, mailer } = buildTestApp();
    const shop = await sellerWithProduct(app, mailer);
    const buyerEmail = 'buyer.known@example.com';
    const buyer = await customer(app, { email: buyerEmail });
    const address = await createAddress(app, buyer.accessToken).expect(201);

    await addToCart(app, buyer.accessToken, {
      productId: shop.productId,
      variantId: shop.variantId,
      quantity: 1,
    }).expect(201);

    const placed = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
      email: 'someone.else@example.com',
      customerEmail: 'someone.else@example.com',
    }).expect(201);

    const { order } = placed.body.data;

    // The body tried to set a different email. The order carries the account's.
    expect(order.customerEmail).toBe(buyerEmail);

    const stored = await Order.findById(order.id);
    expect(stored.customerEmail).toBe(buyerEmail);
    expect(stored.customerEmail).not.toBe('someone.else@example.com');
  });
});
