import { describe, expect, it } from 'vitest';

import {
  PAYMENT_STATUS,
  SELLER_ORDER_STATUS as S,
  STOCK_RESTORING_STATUSES,
  assertMove,
  canMove,
  computeParentStatus,
  computePaymentStatus,
} from '../../src/modules/order/order.states.js';

function codeOf(fn) {
  try {
    fn();
  } catch (error) {
    return error.code;
  }

  return null;
}

describe('seller order state machine', () => {
  it('walks the happy path for the seller', () => {
    expect(canMove(S.PENDING, S.CONFIRMED, 'seller')).toBe(true);
    expect(canMove(S.CONFIRMED, S.PROCESSING, 'seller')).toBe(true);
    expect(canMove(S.PROCESSING, S.SHIPPED, 'seller')).toBe(true);
    expect(canMove(S.SHIPPED, S.DELIVERED, 'seller')).toBe(true);
    expect(canMove(S.DELIVERED, S.RETURNED, 'seller')).toBe(true);
  });

  it('refuses a jump over the steps', () => {
    expect(codeOf(() => assertMove(S.PENDING, S.DELIVERED, 'seller'))).toBe(
      'INVALID_STATE_TRANSITION',
    );
    expect(codeOf(() => assertMove(S.CONFIRMED, S.SHIPPED, 'seller'))).toBe(
      'INVALID_STATE_TRANSITION',
    );
  });

  it('lets a customer cancel only before the parcel moves', () => {
    expect(canMove(S.PENDING, S.CANCELLED, 'customer')).toBe(true);
    expect(canMove(S.CONFIRMED, S.CANCELLED, 'customer')).toBe(true);
    expect(canMove(S.PROCESSING, S.CANCELLED, 'customer')).toBe(false);
    expect(canMove(S.SHIPPED, S.CANCELLED, 'customer')).toBe(false);
  });

  it('lets the seller cancel only while the order is still pending', () => {
    expect(canMove(S.PENDING, S.CANCELLED, 'seller')).toBe(true);
    expect(canMove(S.CONFIRMED, S.CANCELLED, 'seller')).toBe(false);
    expect(canMove(S.PROCESSING, S.CANCELLED, 'seller')).toBe(false);
  });

  it('keeps the seller out of the money and the customer out of the parcel', () => {
    expect(canMove(S.PROCESSING, S.SHIPPED, 'customer')).toBe(false);
    expect(canMove(S.SHIPPED, S.DELIVERED, 'customer')).toBe(false);
    expect(canMove(S.SHIPPED, S.DELIVERED, 'admin')).toBe(false);
    expect(canMove(S.SHIPPED, S.DELIVERY_FAILED, 'seller')).toBe(true);
  });

  it('lets an admin cancel and return, and nothing else', () => {
    expect(canMove(S.PENDING, S.CANCELLED, 'admin')).toBe(true);
    expect(canMove(S.PROCESSING, S.CANCELLED, 'admin')).toBe(true);
    expect(canMove(S.DELIVERED, S.RETURNED, 'admin')).toBe(true);
    expect(canMove(S.CONFIRMED, S.PROCESSING, 'admin')).toBe(false);
  });

  it('has no way out of a cancelled or returned order', () => {
    expect(canMove(S.CANCELLED, S.PENDING, 'admin')).toBe(false);
    expect(canMove(S.RETURNED, S.DELIVERED, 'seller')).toBe(false);
  });

  it('puts stock back on a cancel or a return, not on a failed delivery', () => {
    expect(STOCK_RESTORING_STATUSES).toContain(S.CANCELLED);
    expect(STOCK_RESTORING_STATUSES).toContain(S.RETURNED);
    expect(STOCK_RESTORING_STATUSES).not.toContain(S.DELIVERY_FAILED);
  });
});

describe('parent order status', () => {
  it('is the shared state when every part agrees', () => {
    expect(computeParentStatus([S.PENDING, S.PENDING])).toBe(S.PENDING);
    expect(computeParentStatus([S.DELIVERED, S.DELIVERED])).toBe(S.DELIVERED);
  });

  it('is the least advanced active part when they disagree', () => {
    expect(computeParentStatus([S.DELIVERED, S.SHIPPED])).toBe(S.SHIPPED);
    expect(computeParentStatus([S.CONFIRMED, S.PROCESSING])).toBe(S.CONFIRMED);
    expect(computeParentStatus([S.DELIVERED, S.CANCELLED, S.PROCESSING])).toBe(S.PROCESSING);
  });

  it('is closed when every part is finished, but differently', () => {
    expect(computeParentStatus([S.DELIVERED, S.CANCELLED])).toBe('closed');
    expect(computeParentStatus([S.RETURNED, S.DELIVERY_FAILED])).toBe('closed');
  });
});

describe('payment status', () => {
  it('is separate from the order status', () => {
    expect(computePaymentStatus([PAYMENT_STATUS.NOT_COLLECTED])).toBe(PAYMENT_STATUS.NOT_COLLECTED);
    expect(computePaymentStatus([PAYMENT_STATUS.COLLECTED])).toBe(PAYMENT_STATUS.COLLECTED);
    expect(computePaymentStatus([PAYMENT_STATUS.RECONCILED, PAYMENT_STATUS.COLLECTED])).toBe(
      PAYMENT_STATUS.COLLECTED,
    );
    expect(computePaymentStatus([PAYMENT_STATUS.RECONCILED, PAYMENT_STATUS.RECONCILED])).toBe(
      PAYMENT_STATUS.RECONCILED,
    );
  });

  it('says partially collected when only one store has been paid', () => {
    expect(computePaymentStatus([PAYMENT_STATUS.COLLECTED, PAYMENT_STATUS.NOT_COLLECTED])).toBe(
      'partially_collected',
    );
  });

  it('says nothing was collected when there is nothing to collect', () => {
    expect(computePaymentStatus([])).toBe(PAYMENT_STATUS.NOT_COLLECTED);
  });
});
