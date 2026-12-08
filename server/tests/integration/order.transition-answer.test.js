import { describe, expect, it } from 'vitest';

import { Notification } from '../../src/modules/notification/notification.model.js';
import { buildTestApp } from '../helpers/app.js';
import { testMailer } from '../helpers/mail.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

async function setup() {
  const mailer = testMailer();
  const { app } = buildTestApp({ mailer });
  const first = await sellerWithProduct(app, mailer, { price: 100_000, stock: 5 });

  return { app, mailer, first };
}

describe('a status change while the mail server does not answer', () => {
  it('answers the seller, and still writes the notification the customer reads', async () => {
    const { app, mailer, first } = await setup();
    const buyer = await readyCustomer(app, first, {});
    const placed = await checkout(app, buyer.accessToken, {
      addressId: buyer.addressId,
    }).expect(201);
    const sellerOrderId = placed.body.data.order.sellers[0].id;

    // From here the mail server takes the message and never answers.
    mailer.silent = true;

    const started = Date.now();
    const answer = await transition(app, first.seller.accessToken, sellerOrderId, {
      to: 'confirmed',
    }).expect(200);
    const elapsed = Date.now() - started;

    expect(answer.body.data.order.status).toBe('confirmed');
    expect(answer.body.data.order.timeline.at(-1).to).toBe('confirmed');
    // The whole point: the answer is the commit, not the email.
    expect(elapsed).toBeLessThan(3000);

    // The customer still has the notification in the app, written in the same
    // transaction as the status; only the email is left waiting.
    const rows = await Notification.countDocuments({
      sellerOrder: sellerOrderId,
      'data.status': 'confirmed',
    });
    expect(rows).toBe(1);
  });

  it('answers the checkout that places the order, for the same reason', async () => {
    const { app, mailer, first } = await setup();
    const buyer = await readyCustomer(app, first, {});
    mailer.silent = true;

    const started = Date.now();
    await checkout(app, buyer.accessToken, { addressId: buyer.addressId }).expect(201);
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(3000);
  });
});
