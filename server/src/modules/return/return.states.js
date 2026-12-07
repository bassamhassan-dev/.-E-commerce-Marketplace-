/**
 * Returns, and the money that comes back with them (OPEN-04, OPEN-05, OPEN-06).
 *
 * The seller decides first because they hold the goods and the cash; the buyer
 * can appeal that decision to an admin, and the admin's decision is the last
 * word. Nothing here moves money on its own: a refund is recorded by the
 * seller, verified by an admin, and only then posted to the ledger.
 */
export const RETURN_STATUS = Object.freeze({
  REQUESTED: 'requested',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  ESCALATED: 'escalated',
  REFUND_RECORDED: 'refund_recorded',
  REFUNDED: 'refunded',
});

export const RETURN_STATUS_VALUES = Object.freeze(Object.values(RETURN_STATUS));

/** The 14 days the consumer protection law gives the buyer, counted from delivery. */
export const RETURN_WINDOW_DAYS = 14;

/** The reason decides who pays for the parcel coming back (OPEN-06). */
export const RETURN_REASON = Object.freeze({
  CHANGED_MIND: 'changed_mind',
  DEFECTIVE: 'defective',
  WRONG_ITEM: 'wrong_item',
  NOT_AS_DESCRIBED: 'not_as_described',
});

export const RETURN_REASON_VALUES = Object.freeze(Object.values(RETURN_REASON));

export const SELLER_FAULT_REASONS = Object.freeze([
  RETURN_REASON.DEFECTIVE,
  RETURN_REASON.WRONG_ITEM,
  RETURN_REASON.NOT_AS_DESCRIBED,
]);

/** Change of mind: the buyer pays the way back. The seller's fault: the seller does. */
export function reverseShippingPaidBy(reason) {
  return SELLER_FAULT_REASONS.includes(reason) ? 'seller' : 'customer';
}

/** The seller hands the money back in cash, or sends it to a wallet. */
export const REFUND_METHOD = Object.freeze({
  CASH: 'cash',
  WALLET: 'wallet',
});

export const REFUND_METHOD_VALUES = Object.freeze(Object.values(REFUND_METHOD));
