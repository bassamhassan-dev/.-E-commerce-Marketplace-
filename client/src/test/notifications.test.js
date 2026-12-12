import { describe, expect, it } from 'vitest';

import { notificationPath } from '../lib/notifications';

const order = { id: 'o1' };
const sellerOrder = { id: 'so1' };
const returnRequest = { id: 'r1' };
const product = { id: 'p1' };
const conversation = { id: 'c1' };
const application = { id: 'a1' };

describe('where a notification lands', () => {
  it('opens the record the row is about', () => {
    expect(notificationPath({ type: 'order_status', role: 'customer', order })).toBe('/orders/o1');
    expect(notificationPath({ type: 'new_order', role: 'seller', sellerOrder })).toBe(
      '/seller/orders/so1',
    );
    expect(notificationPath({ type: 'order_event_admin', role: 'admin', sellerOrder })).toBe(
      '/admin/orders/so1',
    );
    expect(notificationPath({ type: 'return_requested', role: 'seller', returnRequest })).toBe(
      '/seller/returns/r1',
    );
    expect(notificationPath({ type: 'return_escalated', role: 'admin', returnRequest })).toBe(
      '/admin/returns/r1',
    );
    expect(notificationPath({ type: 'application_submitted', role: 'admin', application })).toBe(
      '/admin/applications/a1',
    );
  });

  it('sends each role to its own product screen', () => {
    expect(notificationPath({ type: 'stock_out', role: 'seller', product })).toBe(
      '/seller/products/p1',
    );
    expect(notificationPath({ type: 'stock_out', role: 'admin', product })).toBe(
      '/admin/products/p1',
    );
  });

  it('opens the conversation the message is in', () => {
    expect(notificationPath({ type: 'chat_message', role: 'customer', conversation })).toBe(
      '/messages/c1',
    );
    expect(notificationPath({ type: 'chat_message', role: 'seller', conversation })).toBe(
      '/seller/messages/c1',
    );
  });

  it('answers null rather than a guess when the row has no record', () => {
    expect(notificationPath({ type: 'new_order', role: 'seller' })).toBeNull();
    expect(notificationPath({ type: 'chat_message', role: 'seller' })).toBeNull();
    expect(notificationPath({ type: 'something_new', role: 'admin' })).toBeNull();
    expect(notificationPath(null)).toBeNull();
  });
});
