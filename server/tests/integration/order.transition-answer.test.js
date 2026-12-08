import { describe, expect, it } from 'vitest';

import { Notification } from '../../src/modules/notification/notification.model.js';
import { buildTestApp } from '../helpers/app.js';
import { checkout, readyCustomer, sellerWithProduct, transition } from '../helpers/checkout.js';

/**
 * A mailbox whose server can be made to stop answering.
 *
 * This is what the live SMTP host did: the connection opened and then sat
 * there, and nodemailer's own defaults wait minutes before giving up. The API
 * awaited that send inside the request, so the order changed in the database
 * and the response never came back. The seller saw a timeout on a change that
 * had already happened, and believed nothing had moved until he refreshed.
 *
 * The setup emails still go through, so only the send under test is silent.
 */
function testMailer() {
  return {
    mode: 'smtp',
    outbox: [],
    silent: false,
    send(message) {
      this.outbox.push({ ...message, sentAt: new Date() });
      if (this.silent) return new Promise(() => {});

      return Promise.resolve({ transport: 'smtp', messageId: `test-${this.outbox.length}` });
    },
    clearOutbox() {
      this.outbox.length = 0;
    },
  };
}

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
