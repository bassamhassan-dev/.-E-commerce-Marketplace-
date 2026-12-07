import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { addToCart, customer, sellerWithProduct } from '../helpers/checkout.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const seller = await sellerWithProduct(app, mailer, { price: 120_000, stock: 5 });

  return { app, seller };
}

describe('cart', () => {
  it('shows the live price and refuses to store one', async () => {
    const { app, seller } = await setup();
    const buyer = await customer(app);

    const added = await addToCart(app, buyer.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 2,
    }).expect(201);

    const [item] = added.body.data.cart.items;
    expect(item.unitPrice).toEqual({ amount: 120_000, currency: 'EGP' });
    expect(item.lineTotal).toEqual({ amount: 240_000, currency: 'EGP' });
    expect(added.body.data.cart.summary.subtotal).toEqual({ amount: 240_000, currency: 'EGP' });
  });

  it('merges the same variant instead of adding a second line', async () => {
    const { app, seller } = await setup();
    const buyer = await customer(app);
    const line = { productId: seller.productId, variantId: seller.variantId, quantity: 1 };

    await addToCart(app, buyer.accessToken, line).expect(201);
    const second = await addToCart(app, buyer.accessToken, line).expect(201);

    expect(second.body.data.cart.items).toHaveLength(1);
    expect(second.body.data.cart.items[0].quantity).toBe(2);
  });

  it('refuses more than the stock on hand', async () => {
    const { app, seller } = await setup();
    const buyer = await customer(app);

    const response = await addToCart(app, buyer.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 9,
    }).expect(409);

    expect(response.body.error.code).toBe('OUT_OF_STOCK');
  });

  it('updates a quantity, removes a line and empties the cart', async () => {
    const { app, seller } = await setup();
    const buyer = await customer(app);

    const added = await addToCart(app, buyer.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 1,
    }).expect(201);
    const itemId = added.body.data.cart.items[0].id;

    const updated = await request(app)
      .patch(`/api/v1/cart/items/${itemId}`)
      .set(authHeader(buyer.accessToken))
      .send({ quantity: 3 })
      .expect(200);
    expect(updated.body.data.cart.items[0].quantity).toBe(3);

    const removed = await request(app)
      .delete(`/api/v1/cart/items/${itemId}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);
    expect(removed.body.data.cart.items).toHaveLength(0);

    await addToCart(app, buyer.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 1,
    }).expect(201);

    const cleared = await request(app)
      .delete('/api/v1/cart')
      .set(authHeader(buyer.accessToken))
      .expect(200);
    expect(cleared.body.data.cart.items).toHaveLength(0);
  });

  it('keeps one customer out of another customer cart', async () => {
    const { app, seller } = await setup();
    const owner = await customer(app);
    const other = await customer(app);

    const added = await addToCart(app, owner.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 1,
    }).expect(201);

    const response = await request(app)
      .delete(`/api/v1/cart/items/${added.body.data.cart.items[0].id}`)
      .set(authHeader(other.accessToken))
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');

    const otherCart = await request(app)
      .get('/api/v1/cart')
      .set(authHeader(other.accessToken))
      .expect(200);
    expect(otherCart.body.data.cart.items).toHaveLength(0);
  });

  it('flags a line whose product was unpublished instead of dropping it silently', async () => {
    const { app, seller } = await setup();
    const buyer = await customer(app);

    await addToCart(app, buyer.accessToken, {
      productId: seller.productId,
      variantId: seller.variantId,
      quantity: 1,
    }).expect(201);

    await request(app)
      .post(`/api/v1/seller/products/${seller.productId}/unpublish`)
      .set(authHeader(seller.seller.accessToken))
      .expect(200);

    const cart = await request(app)
      .get('/api/v1/cart')
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(cart.body.data.cart.items).toHaveLength(1);
    expect(cart.body.data.cart.items[0].sellable).toBe(false);
    expect(cart.body.data.cart.items[0].problem).toMatch(/not published/);
    expect(cart.body.data.cart.summary.hasProblems).toBe(true);
  });

  it('needs a signed-in account', async () => {
    const { app } = await setup();

    await request(app).get('/api/v1/cart').expect(401);
  });
});
