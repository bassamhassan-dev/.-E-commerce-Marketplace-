import { AppError } from '../../shared/errors/app-error.js';

/**
 * Two separate state machines, and they never write each other's fields:
 *
 *  - the order status: where the goods are
 *  - the payment status: where the money is
 *
 * A delivered order is not the same thing as collected cash, and a cancelled
 * order says nothing about money that was never collected. Keeping them apart
 * is what stops "delivered" from being read as "paid".
 */
export const SELLER_ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  DELIVERY_FAILED: 'delivery_failed',
  RETURNED: 'returned',
});

export const SELLER_ORDER_STATUS_VALUES = Object.freeze(Object.values(SELLER_ORDER_STATUS));

export const PAYMENT_STATUS = Object.freeze({
  NOT_COLLECTED: 'not_collected',
  COLLECTED: 'collected',
  REMITTED: 'remitted',
  RECONCILED: 'reconciled',
  DISPUTED: 'disputed',
  REVERSED: 'reversed',
  ADJUSTMENT_REQUIRED: 'adjustment_required',
});

export const PAYMENT_STATUS_VALUES = Object.freeze(Object.values(PAYMENT_STATUS));

/**
 * Who may move a seller order from one state to the next. A customer can stop
 * an order only before it ships; after that the parcel is with the courier and
 * the seller is the one who can report what happened to it.
 *
 * Cancelling is narrow on purpose (OPEN-10): a seller stops an order only while
 * it is still Pending, because nothing has been packed yet. Once the order is
 * Confirmed the parcel is being prepared, and stopping it is the admin's call.
 */
export const SELLER_ORDER_TRANSITIONS = Object.freeze({
  [SELLER_ORDER_STATUS.PENDING]: {
    [SELLER_ORDER_STATUS.CONFIRMED]: ['seller'],
    [SELLER_ORDER_STATUS.CANCELLED]: ['customer', 'seller', 'admin'],
  },
  [SELLER_ORDER_STATUS.CONFIRMED]: {
    [SELLER_ORDER_STATUS.PROCESSING]: ['seller'],
    [SELLER_ORDER_STATUS.CANCELLED]: ['customer', 'admin'],
  },
  [SELLER_ORDER_STATUS.PROCESSING]: {
    [SELLER_ORDER_STATUS.SHIPPED]: ['seller'],
    [SELLER_ORDER_STATUS.CANCELLED]: ['admin'],
  },
  [SELLER_ORDER_STATUS.SHIPPED]: {
    [SELLER_ORDER_STATUS.DELIVERED]: ['seller'],
    [SELLER_ORDER_STATUS.DELIVERY_FAILED]: ['seller'],
  },
  [SELLER_ORDER_STATUS.DELIVERED]: {
    [SELLER_ORDER_STATUS.RETURNED]: ['seller', 'admin'],
  },
  [SELLER_ORDER_STATUS.DELIVERY_FAILED]: {
    [SELLER_ORDER_STATUS.RETURNED]: ['seller'],
  },
  [SELLER_ORDER_STATUS.CANCELLED]: {},
  [SELLER_ORDER_STATUS.RETURNED]: {},
});

/**
 * The money machine, separate from the order machine. `collected` is only ever
 * written by the delivery transition, never by hand; the seller records the
 * remittance and the admin is the one who reconciles or disputes it. A settled
 * entry is corrected by a reversing entry, not by moving the state back.
 */
export const PAYMENT_TRANSITIONS = Object.freeze({
  [PAYMENT_STATUS.NOT_COLLECTED]: {
    [PAYMENT_STATUS.COLLECTED]: ['seller'],
  },
  [PAYMENT_STATUS.COLLECTED]: {
    [PAYMENT_STATUS.REMITTED]: ['seller'],
    [PAYMENT_STATUS.DISPUTED]: ['admin'],
    [PAYMENT_STATUS.REVERSED]: ['admin'],
  },
  [PAYMENT_STATUS.REMITTED]: {
    [PAYMENT_STATUS.RECONCILED]: ['admin'],
    [PAYMENT_STATUS.DISPUTED]: ['admin'],
  },
  [PAYMENT_STATUS.RECONCILED]: {
    [PAYMENT_STATUS.REVERSED]: ['admin'],
  },
  [PAYMENT_STATUS.DISPUTED]: {
    [PAYMENT_STATUS.RECONCILED]: ['admin'],
    [PAYMENT_STATUS.ADJUSTMENT_REQUIRED]: ['admin'],
  },
  [PAYMENT_STATUS.REVERSED]: {},
  [PAYMENT_STATUS.ADJUSTMENT_REQUIRED]: {
    [PAYMENT_STATUS.RECONCILED]: ['admin'],
  },
});

export function assertPaymentMove(from, to, role) {
  if (!(PAYMENT_TRANSITIONS[from]?.[to] ?? []).includes(role)) {
    throw new AppError(
      'INVALID_STATE_TRANSITION',
      `A ${role} cannot move the money state from "${from}" to "${to}"`,
    );
  }
}

/**
 * States that put the stock back on the shelf. `delivery_failed` is not one of
 * them: the parcel is still out with the courier, and it only comes back when
 * the order moves to `returned`. Restoring on failure would count the same
 * units twice.
 */
export const STOCK_RESTORING_STATUSES = Object.freeze([
  SELLER_ORDER_STATUS.CANCELLED,
  SELLER_ORDER_STATUS.RETURNED,
]);

/** Terminal states, for the parent order. */
export const TERMINAL_STATUSES = Object.freeze([
  SELLER_ORDER_STATUS.DELIVERED,
  SELLER_ORDER_STATUS.CANCELLED,
  SELLER_ORDER_STATUS.DELIVERY_FAILED,
  SELLER_ORDER_STATUS.RETURNED,
]);

const PROGRESS_ORDER = Object.freeze([
  SELLER_ORDER_STATUS.PENDING,
  SELLER_ORDER_STATUS.CONFIRMED,
  SELLER_ORDER_STATUS.PROCESSING,
  SELLER_ORDER_STATUS.SHIPPED,
]);

export function canMove(from, to, role) {
  return (SELLER_ORDER_TRANSITIONS[from]?.[to] ?? []).includes(role);
}

export function assertMove(from, to, role) {
  if (!canMove(from, to, role)) {
    throw new AppError(
      'INVALID_STATE_TRANSITION',
      `A ${role} cannot move this order from "${from}" to "${to}"`,
    );
  }
}

/**
 * The parent order has no status field. It is computed from its seller orders
 * every time it is read, so it can never contradict them: one source of truth.
 *
 *  - all in the same state           -> that state
 *  - otherwise, still active parts   -> the least advanced active state
 *  - all finished, but differently   -> "closed" (look at the parts)
 */
export function computeParentStatus(statuses) {
  if (statuses.length === 0) return SELLER_ORDER_STATUS.PENDING;

  const unique = new Set(statuses);
  if (unique.size === 1) return statuses[0];

  const active = statuses.filter((status) => !TERMINAL_STATUSES.includes(status));
  if (active.length === 0) return 'closed';

  return PROGRESS_ORDER.find((status) => active.includes(status)) ?? SELLER_ORDER_STATUS.PENDING;
}

/**
 * Same idea for money: not_collected until something is collected, then
 * collected (or partially_collected across several stores), and remitted /
 * reconciled once the money slice (S6) knows about it.
 */
export function computePaymentStatus(statuses) {
  const collected = statuses.filter((status) =>
    [PAYMENT_STATUS.COLLECTED, PAYMENT_STATUS.REMITTED, PAYMENT_STATUS.RECONCILED].includes(status),
  );

  if (collected.length === 0) return PAYMENT_STATUS.NOT_COLLECTED;
  if (statuses.every((status) => status === PAYMENT_STATUS.RECONCILED)) {
    return PAYMENT_STATUS.RECONCILED;
  }
  if (collected.length === statuses.length) return PAYMENT_STATUS.COLLECTED;

  return 'partially_collected';
}
