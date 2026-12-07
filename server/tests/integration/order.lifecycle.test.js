import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { InventoryMovement } from '../../src/modules/inventory/inventory.model.js';
import { Order } from '../../src/modules/order/order.model.js';
import { Product } from '../../src/modules/product/product.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import {
  addToCart,
  checkout,
  createAddress,
  customer,
  readyCustomer,
  sellerWithProduct,
  transition,
} from '../helpers/checkout.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const first = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });
  const second = await sellerWithProduct(app, mailer, { price: 40_000, stock: 5 });

  return { app, first, second };
}

async function placedOrder(app, seller, options = {}) {
  const buyer = await readyCustomer(app, seller, options);
  const response = await checkout(app, buyer.accessToken, {
    addressId: buyer.addressId,
  }).expect(201);

  return {
    buyer,
    order: response.body.data.order,
    sellerOrderId: response.body.data.order.sellers[0].id,
  };
}

function stockOf(productId) {
  return Product.findById(productId).then((product) => product.variants[0].stock);
}

async function walkToShipped(app, accessToken, sellerOrderId) {
  await transition(app, accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
  await transition(app, accessToken, sellerOrderId, { to: 'processing' }).expect(200);

  return transition(app, accessToken, sellerOrderId, {
    to: 'shipped',
    shippingCompany: 'Aramex',
    trackingNumber: 'ARX-123456',
  }).expect(200);
}

describe('order lifecycle', () => {
  it('walks a cash on delivery order from placed to collected', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    const confirmed = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'confirmed',
    }).expect(200);
    expect(confirmed.body.data.order.status).toBe('confirmed');

    const shipped = await walkToShippedFromProcessing(app, first, sellerOrderId);
    expect(shipped.body.data.order.shipment.status).toBe('shipped');
    expect(shipped.body.data.order.shipment.trackingNumber).toBe('ARX-123456');
    expect(shipped.body.data.order.shipment.shippingCompany).toBe('Aramex');

    const delivered = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'delivered',
      collectedAmount: 105_000,
    }).expect(200);

    expect(delivered.body.data.order.status).toBe('delivered');
    expect(delivered.body.data.order.paymentStatus).toBe('collected');
    expect(delivered.body.data.order.collectedAmount).toEqual({
      amount: 105_000,
      currency: 'EGP',
    });
    expect(delivered.body.data.order.shipment.status).toBe('delivered');

    const roles = delivered.body.data.order.timeline.map((entry) => entry.actorRole);
    expect(roles).toEqual(['customer', 'seller', 'seller', 'seller', 'seller']);
    expect(delivered.body.data.order.timeline.at(-1).to).toBe('delivered');
  });

  async function walkToShippedFromProcessing(app, seller, sellerOrderId) {
    await transition(app, seller.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );

    return transition(app, seller.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-123456',
    }).expect(200);
  }

  it('refuses to ship without the company and the tracking number', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    await transition(app, first.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
    await transition(app, first.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );

    const response = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'shipped',
    }).expect(422);

    expect(response.body.error.code).toBe('TRACKING_REQUIRED');
  });

  it('refuses a collected amount that does not match the order', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);
    await walkToShipped(app, first.seller.accessToken, sellerOrderId);

    const response = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'delivered',
      collectedAmount: 1,
    }).expect(422);

    expect(response.body.error.code).toBe('PAYMENT_AMOUNT_INVALID');
  });

  it('refuses a transition that skips a step', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    const response = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'delivered',
    }).expect(409);

    expect(response.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('keeps a seller out of another store order', async () => {
    const { app, first, second } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    const response = await transition(app, second.seller.accessToken, sellerOrderId, {
      to: 'confirmed',
    }).expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('puts the stock back and drops the total when a customer cancels', async () => {
    const { app, first } = await setup();
    const { buyer, order } = await placedOrder(app, first, { quantity: 2 });

    expect(await stockOf(first.productId)).toBe(3);

    const cancelled = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set(authHeader(buyer.accessToken))
      .send({ reason: 'I ordered the wrong colour' })
      .expect(200);

    expect(cancelled.body.data.order.status).toBe('cancelled');
    expect(cancelled.body.data.order.sellers[0].cancelledBy).toBe('customer');
    expect(cancelled.body.data.order.sellers[0].cancelReason).toBe('I ordered the wrong colour');
    expect(cancelled.body.data.order.grandTotal).toEqual({ amount: 0, currency: 'EGP' });
    expect(cancelled.body.data.order.itemsCount).toBe(0);

    expect(await stockOf(first.productId)).toBe(5);

    const restored = await InventoryMovement.find({
      product: first.productId,
      reason: 'order_cancelled',
    });
    expect(restored).toHaveLength(1);
    expect(restored[0].delta).toBe(2);
    expect(restored[0].stockAfter).toBe(5);
  });

  it('refuses a cancel once the parcel is with the courier', async () => {
    const { app, first } = await setup();
    const { buyer, order, sellerOrderId } = await placedOrder(app, first);

    await walkToShipped(app, first.seller.accessToken, sellerOrderId);

    const response = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set(authHeader(buyer.accessToken))
      .send({})
      .expect(409);

    expect(response.body.error.code).toBe('ORDER_NOT_CANCELLABLE');
    expect(await stockOf(first.productId)).toBe(4);
  });

  it('computes the parent status and the money state from the parts', async () => {
    const { app, first, second } = await setup();
    const buyer = await customer(app);
    const address = await createAddress(app, buyer.accessToken).expect(201);

    for (const seller of [first, second]) {
      await addToCart(app, buyer.accessToken, {
        productId: seller.productId,
        variantId: seller.variantId,
        quantity: 1,
      }).expect(201);
    }

    const placed = await checkout(app, buyer.accessToken, {
      addressId: address.body.data.address.id,
    }).expect(201);

    const order = placed.body.data.order;
    const firstPart = order.sellers.find((part) => part.items[0].unitPrice.amount === 100_000).id;
    const secondPart = order.sellers.find((part) => part.items[0].unitPrice.amount === 40_000).id;

    await walkToShipped(app, first.seller.accessToken, firstPart);
    await transition(app, first.seller.accessToken, firstPart, {
      to: 'delivered',
      collectedAmount: 105_000,
    }).expect(200);

    await walkToShipped(app, second.seller.accessToken, secondPart);

    const shipped = await request(app)
      .get(`/api/v1/orders/${order.id}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(shipped.body.data.order.sellers.map((part) => part.status).sort()).toEqual([
      'delivered',
      'shipped',
    ]);
    expect(shipped.body.data.order.status).toBe('shipped');
    expect(shipped.body.data.order.paymentStatus).toBe('partially_collected');
    expect(shipped.body.data.order.grandTotal).toEqual({ amount: 150_000, currency: 'EGP' });

    await transition(app, second.seller.accessToken, secondPart, {
      to: 'delivered',
      collectedAmount: 45_000,
    }).expect(200);

    const done = await request(app)
      .get(`/api/v1/orders/${order.id}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(done.body.data.order.status).toBe('delivered');
    expect(done.body.data.order.paymentStatus).toBe('collected');
  });

  it('records an admin override in the audit log', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    const response = await request(app)
      .post(`/api/v1/admin/orders/${sellerOrderId}/transitions`)
      .set(authHeader(first.admin.accessToken))
      .send({ to: 'cancelled', reason: 'The store closed suddenly' })
      .expect(200);

    expect(response.body.data.order.status).toBe('cancelled');
    expect(response.body.data.order.cancelledBy).toBe('admin');

    const entries = await AuditLog.find({ resourceType: 'sellerOrder' });
    expect(entries).toHaveLength(1);
    expect(entries[0].action).toBe('order.transition.cancelled');
    expect(entries[0].resourceId).toBe(sellerOrderId);
    expect(entries[0].metadata.reason).toBe('The store closed suddenly');
  });

  it('puts the stock back when a delivered order is returned', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);
    await walkToShipped(app, first.seller.accessToken, sellerOrderId);
    await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'delivered',
      collectedAmount: 105_000,
    }).expect(200);

    expect(await stockOf(first.productId)).toBe(4);

    const returned = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'returned',
      reason: 'The buyer sent it back',
    }).expect(200);

    expect(returned.body.data.order.status).toBe('returned');
    expect(await stockOf(first.productId)).toBe(5);
    expect(
      await InventoryMovement.countDocuments({ product: first.productId, reason: 'return' }),
    ).toBe(1);
  });

  it('keeps the stock reserved when a delivery fails, and restores it on return', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);
    await walkToShipped(app, first.seller.accessToken, sellerOrderId);

    const failed = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'delivery_failed',
      reason: 'Nobody answered the door',
    }).expect(200);

    expect(failed.body.data.order.status).toBe('delivery_failed');
    expect(failed.body.data.order.shipment.status).toBe('failed');
    expect(await stockOf(first.productId)).toBe(4);

    await transition(app, first.seller.accessToken, sellerOrderId, { to: 'returned' }).expect(200);

    expect(await stockOf(first.productId)).toBe(5);
    expect(
      await InventoryMovement.countDocuments({ product: first.productId, reason: 'return' }),
    ).toBe(1);
  });

  it('lets the seller cancel before shipping and puts the stock back', async () => {
    const { app, first } = await setup();
    const { sellerOrderId } = await placedOrder(app, first);

    const cancelled = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'cancelled',
      reason: 'Out of stock after all',
    }).expect(200);

    expect(cancelled.body.data.order.cancelledBy).toBe('seller');
    expect(await stockOf(first.productId)).toBe(5);
    expect(await Order.countDocuments({ paymentStatus: 'not_collected' })).toBe(1);
  });
});

describe('shipping companies', () => {
  it('only accepts a courier the store registered, and builds the tracking link', async () => {
    const { app, first } = await setup();

    const saved = await request(app)
      .put('/api/v1/seller/store/shipping-companies')
      .set(authHeader(first.seller.accessToken))
      .send({
        companies: [
          { name: 'Aramex', trackingUrlPattern: 'https://track.aramex.test/{tracking}' },
          { name: 'Mylerz' },
        ],
      })
      .expect(200);

    expect(saved.body.data.store.shippingCompanies).toHaveLength(2);

    const { sellerOrderId } = await placedOrder(app, first);
    await transition(app, first.seller.accessToken, sellerOrderId, { to: 'confirmed' }).expect(200);
    await transition(app, first.seller.accessToken, sellerOrderId, { to: 'processing' }).expect(
      200,
    );

    const unknown = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'DHL',
      trackingNumber: 'DHL-1',
    }).expect(422);

    expect(unknown.body.error.code).toBe('SHIPPING_COMPANY_UNKNOWN');

    const shipped = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'shipped',
      shippingCompany: 'Aramex',
      trackingNumber: 'ARX-9',
    }).expect(200);

    expect(shipped.body.data.order.shipment.trackingUrl).toBe('https://track.aramex.test/ARX-9');
  });

  it('refuses a tracking pattern with nowhere to put the number', async () => {
    const { app, first } = await setup();

    const response = await request(app)
      .put('/api/v1/seller/store/shipping-companies')
      .set(authHeader(first.seller.accessToken))
      .send({ companies: [{ name: 'Aramex', trackingUrlPattern: 'https://track.aramex.test/' }] })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
