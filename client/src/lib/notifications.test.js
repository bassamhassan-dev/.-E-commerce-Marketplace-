import { beforeEach, describe, expect, it, vi } from 'vitest';

const { notificationCopy, notificationPath, isClickable, countText } = await import('./notifications');
const { moneyFromMinor } = await import('./format');

const NOTE = (type, data = {}, over = {}) => ({ type, data, role: 'seller', ...over });

beforeEach(() => {
  window.localStorage.clear();
});

describe('what a notification says', () => {
  it('tells a shop about a new order, with the number and the money', () => {
    const copy = notificationCopy(NOTE('new_order', { sellerOrderNumber: 'DK-1-A', customerName: 'منى', total: { amount: 125050 } }));

    expect(copy.title).toContain('طلب جديد');
    expect(copy.body).toContain('DK-1-A');
    expect(copy.body).toContain('منى');
    expect(copy.body).toContain(moneyFromMinor(125050));
  });

  it('falls back to a customer with no name, and to no amount when none was sent', () => {
    const copy = notificationCopy(NOTE('new_order', { sellerOrderNumber: 'DK-1-A' }));

    expect(copy.body).toContain('عميل');
    expect(copy.body).not.toContain('ج.م');
  });

  it('says what the desk did to an order, and falls back when the state is unknown', () => {
    expect(notificationCopy(NOTE('seller_order_status', { status: 'shipped', sellerOrderNumber: 'X' })).title).toContain('الشحن');
    expect(notificationCopy(NOTE('seller_order_status', { status: 'weird' })).title).toContain('تحديث');
  });

  it('says a return was approved or refused, and that it can be escalated', () => {
    const approved = notificationCopy(NOTE('return_decided', { decision: 'approved', storeName: 'النور', sellerOrderNumber: 'X' }));
    const refused = notificationCopy(NOTE('return_decided', { decision: 'rejected', storeName: 'النور', sellerOrderNumber: 'X', note: 'خربان' }));

    expect(approved.title).toContain('قبل');
    expect(refused.title).toContain('رفض');
    expect(refused.body).toContain('خربان');
    expect(refused.body).toContain('تصعّد');
  });

  it('says the money went back, with the amount when the row carries one', () => {
    const withAmount = notificationCopy(NOTE('return_refunded', { sellerOrderNumber: 'X', amount: { amount: 50000 } }));

    expect(withAmount.title).toContain('الفلوس');
    expect(withAmount.body).toContain(moneyFromMinor(50000));
    expect(notificationCopy(NOTE('return_refund_recorded', { sellerOrderNumber: 'X' })).body).toContain('المبلغ');
  });

  it('tells a shop its application was approved, or needs work with the reason', () => {
    expect(notificationCopy(NOTE('application_decided', { decision: 'approved', storeName: 'النور' })).title).toContain('اتقبل');
    const needsWork = notificationCopy(NOTE('application_decided', { decision: 'rejected', storeName: 'النور', note: 'الصور' }));
    expect(needsWork.body).toContain('الصور');
  });

  it('tells the desk which shop ran out, and the shop only that its product did', () => {
    const forAdmin = notificationCopy(NOTE('stock_out', { storeName: 'النور', productName: 'حذاء' }, { role: 'admin' }));
    const forSeller = notificationCopy(NOTE('stock_out', { storeName: 'النور', productName: 'حذاء' }));

    expect(forAdmin.body).toContain('النور');
    expect(forSeller.body).not.toContain('النور');
    expect(forSeller.body).toContain('حذاء');
  });

  it('passes a buyer order status to the buyer copy', () => {
    const copy = notificationCopy(NOTE('order_status', { status: 'shipped' }, { role: 'customer' }));

    expect(copy.title).toBeTruthy();
    expect(copy.body).toBeTruthy();
  });

  it('says something happened on the account when it does not know the type', () => {
    const copy = notificationCopy(NOTE('brand_new_thing'));

    expect(copy.title).toContain('تحديث');
    expect(copy.body).toBeTruthy();
  });

  it('reads in English when the shopper chose English', async () => {
    window.localStorage.setItem('dokkan-lang', 'en');
    const fresh = await import('./notifications?en');

    expect(fresh.notificationCopy(NOTE('new_order', { sellerOrderNumber: 'X' })).title).toBe('A new order arrived');
  });
});

describe('where a notification lands', () => {
  it('opens the record the row is about', () => {
    expect(notificationPath({ type: 'new_order', sellerOrder: { id: 'so1' } })).toBe('/seller/orders/so1');
    expect(notificationPath({ type: 'order_event_admin', sellerOrder: { id: 'so1' } })).toBe('/admin/orders/so1');
    expect(notificationPath({ type: 'order_status', order: { id: 'o1' } })).toBe('/orders/o1');
    expect(notificationPath({ type: 'return_requested', returnRequest: { id: 'r1' } })).toBe('/seller/returns/r1');
    expect(notificationPath({ type: 'return_escalated', returnRequest: { id: 'r1' } })).toBe('/admin/returns/r1');
  });

  it('sends the buyer to their own return and the shop to its desk', () => {
    expect(notificationPath({ type: 'return_decided', role: 'seller', returnRequest: { id: 'r1' } })).toBe('/seller/returns/r1');
    expect(notificationPath({ type: 'return_decided', role: 'customer', returnRequest: { id: 'r1' } })).toBe('/returns/r1');
    expect(notificationPath({ type: 'return_refunded', role: 'customer' })).toBe('/orders');
  });

  it('opens the list when the row names no record, and nowhere when there is no list', () => {
    expect(notificationPath({ type: 'application_submitted' })).toBe('/admin/applications');
    expect(notificationPath({ type: 'stock_out', role: 'admin' })).toBe('/admin/products');
    expect(notificationPath({ type: 'stock_out', role: 'seller' })).toBe('/seller/products');
    expect(notificationPath({ type: 'application_decided' })).toBe('/seller');
    expect(notificationPath({ type: 'brand_new_thing' })).toBeNull();
    expect(notificationPath({ type: 'chat_message' })).toBeNull();
    expect(notificationPath(null)).toBeNull();
  });

  it('sends a message to the right desk for each role', () => {
    expect(notificationPath({ type: 'chat_message', role: 'customer', conversation: { id: 'c1' } })).toBe('/messages/c1');
    expect(notificationPath({ type: 'chat_message', role: 'admin', conversation: { id: 'c1' } })).toBe('/admin/messages');
    expect(notificationPath({ type: 'chat_message', role: 'seller', conversation: { id: 'c1' } })).toBe('/seller/messages/c1');
  });

  it('is a button only when there is somewhere to go', () => {
    expect(isClickable({ type: 'new_order', sellerOrder: { id: 'so1' } })).toBe(true);
    expect(isClickable({ type: 'brand_new_thing' })).toBe(false);
  });

  it('writes a count in the shopper\'s digits', () => {
    expect(countText(3)).toBe('٣');
    expect(countText(null)).toBe('٠');
  });
});
