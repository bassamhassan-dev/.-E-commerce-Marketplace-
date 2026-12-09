import { afterEach, describe, expect, it } from 'vitest';

import { setCurrentLanguage } from './format';
import {
  CANCELLABLE_STATUSES,
  ORDER_FLOW,
  ORDER_OFF_FLOW,
  ORDER_STATUS,
  deliveryText,
  formatDate,
  formatDateTime,
  isCancellable,
  notificationCopy,
  orderMoney,
  orderStatus,
  paymentStatus,
  statusInfo,
} from './orderStatus';

afterEach(() => {
  setCurrentLanguage('ar');
  window.localStorage.clear();
});

describe('order vocabulary', () => {
  it('has a label, an icon and a tone for every state the server can send', () => {
    for (const key of [...ORDER_FLOW, ...ORDER_OFF_FLOW]) {
      const meta = orderStatus(key);
      expect(meta.label, key).toBeTruthy();
      expect(meta.tone, key).toBeTruthy();
      expect(meta.Icon, key).toBeTruthy();
    }
    expect(Object.keys(ORDER_STATUS).sort()).toEqual([...ORDER_FLOW, ...ORDER_OFF_FLOW].sort());
  });

  it('shows a state it does not know by its code, quietly, instead of crashing', () => {
    expect(orderStatus('teleported')).toMatchObject({ label: 'teleported', tone: 'muted' });
    expect(paymentStatus('mystery')).toMatchObject({ label: 'mystery', tone: 'muted' });
    expect(statusInfo('teleported').step).toBe(0);
  });

  it('numbers the happy path one to five and leaves the side states at zero', () => {
    expect(ORDER_FLOW.map((s) => statusInfo(s).step)).toEqual([1, 2, 3, 4, 5]);
    for (const s of ORDER_OFF_FLOW) expect(statusInfo(s).step).toBe(0);
  });

  it('reads labels in the language on screen', () => {
    expect(orderStatus('shipped').label).toBe('في الطريق');
    setCurrentLanguage('en');
    expect(orderStatus('shipped').label).toBe('On the way');
    expect(paymentStatus('disputed').label).toBe('Disputed');
  });

  it('lets the buyer cancel only before the shop starts preparing', () => {
    expect(CANCELLABLE_STATUSES).toEqual(['pending', 'confirmed']);
    expect(isCancellable('pending')).toBe(true);
    expect(isCancellable('confirmed')).toBe(true);
    for (const s of ['processing', 'shipped', 'delivered', 'cancelled']) {
      expect(isCancellable(s), s).toBe(false);
    }
  });
});

describe('order money and dates', () => {
  it('shows an API amount in whole pounds', () => {
    setCurrentLanguage('en');
    expect(orderMoney({ amount: 105000, currency: 'EGP' })).toBe('1,050 EGP');
    expect(orderMoney(undefined)).toBe('0 EGP');
  });

  it('gives an empty string for a missing or broken date', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate('nope')).toBe('');
    expect(formatDateTime('nope')).toBe('');
    setCurrentLanguage('en');
    expect(formatDate('2026-12-09T10:00:00Z')).toBe('09/12/2026');
  });

  it('says the shop has not promised a time rather than inventing one', () => {
    setCurrentLanguage('en');
    window.localStorage.setItem('dokkan-lang', 'en');
    expect(deliveryText(null)).toBe('The shop has not set a time yet');
    expect(deliveryText({ minDays: null, maxDays: 3 })).toBe('The shop has not set a time yet');
    expect(deliveryText({ minDays: 2, maxDays: 2 })).toBe('Delivery within 2 day');
    expect(deliveryText({ minDays: 2, maxDays: 4 })).toBe('Delivery in 2 to 4 days');
  });
});

describe('notification sentences', () => {
  const base = { data: { sellerOrderNumber: 'ORD-1', storeName: 'Al Nour' } };

  it('has a sentence for each order status, carrying the number and the shop', () => {
    setCurrentLanguage('en');
    window.localStorage.setItem('dokkan-lang', 'en');

    for (const status of ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'delivery_failed', 'returned']) {
      const copy = notificationCopy({ ...base, type: 'order_status', data: { ...base.data, status } });
      expect(copy.title, status).toBeTruthy();
      expect(copy.body, status).toContain('ORD-1');
    }
  });

  it('adds the tracking number to a shipped order and the reason to a cancelled one', () => {
    window.localStorage.setItem('dokkan-lang', 'en');

    const shipped = notificationCopy({
      type: 'order_status',
      data: { ...base.data, status: 'shipped', trackingNumber: 'ARX-9' },
    });
    expect(shipped.body).toContain('ARX-9');

    const cancelled = notificationCopy({
      type: 'order_status',
      data: { ...base.data, status: 'cancelled', reason: 'out of stock' },
    });
    expect(cancelled.body).toContain('out of stock');
  });

  it('covers every parcel status, and falls back to a plain update for a new one', () => {
    window.localStorage.setItem('dokkan-lang', 'en');

    for (const status of ['picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed', 'returned_to_sender']) {
      const copy = notificationCopy({ type: 'shipment_status', data: { ...base.data, status } });
      expect(copy.body, status).toContain('ORD-1');
    }
    expect(notificationCopy({ type: 'shipment_status', data: { status: 'new_state' } }).title).toBe(
      'An update on your parcel',
    );
    expect(notificationCopy({ type: 'order_status', data: { status: 'new_state' } }).title).toBe(
      'An update on your order',
    );
    expect(notificationCopy({ type: 'order_status' }).title).toBe('An update on your order');
  });

  it('speaks Arabic by default', () => {
    expect(notificationCopy({ ...base, type: 'order_status', data: { ...base.data, status: 'delivered' } }).title).toBe('طلبك وصل');
  });
});
