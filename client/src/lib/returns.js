/**
 * Returns, in the buyer's words.
 *
 * The window, the reasons and who pays for the parcel coming back are the
 * server's rules (return.states.js); this file only reads them out loud, and
 * works out whether the ask is even worth offering so the button is not there
 * when the answer would be no.
 */
export const RETURN_WINDOW_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export const RETURN_REASONS = ['changed_mind', 'defective', 'wrong_item', 'not_as_described'];

/** The shop's fault: the shop pays the way back. Everything else: the buyer does. */
export const SELLER_FAULT_REASONS = ['defective', 'wrong_item', 'not_as_described'];

export const RETURN_STATUS_TONE = {
  requested: 'gold',
  approved: 'tint',
  rejected: 'crimson',
  escalated: 'ink',
  refund_recorded: 'tint',
  refunded: 'link',
};

export function reasonKey(reason) {
  return 'ret.reason.' + reason;
}

export function statusKey(status) {
  return 'ret.status.' + status;
}

export function reasonHintKey(reason) {
  return 'ret.reasonHint.' + reason;
}

export function refundMethodKey(method) {
  return 'ret.refundMethod.' + method;
}

/** The day the parcel reached the buyer: the shipment's, or the cash collection. */
export function deliveredAt(seller) {
  return seller?.shipment?.deliveredAt ?? seller?.collectedAt ?? null;
}

export function windowClosesAt(seller) {
  const at = deliveredAt(seller);
  if (!at) return null;

  const time = new Date(at).getTime();
  if (Number.isNaN(time)) return null;

  return new Date(time + RETURN_WINDOW_DAYS * DAY_MS);
}

/**
 * Can this parcel be sent back, and if not, why not?
 *
 * `why` is a code the screen turns into a sentence: not delivered yet, the
 * window closed, no delivery date to count from, or a return already open.
 */
export function returnableSeller(seller, existing = null, now = Date.now()) {
  if (existing) return { canAsk: false, why: 'already', closesAt: null };
  if (seller?.status !== 'delivered')
    return { canAsk: false, why: 'not_delivered', closesAt: null };

  const closesAt = windowClosesAt(seller);
  if (!closesAt) return { canAsk: false, why: 'no_date', closesAt: null };
  if (now > closesAt.getTime()) return { canAsk: false, why: 'closed', closesAt };

  return { canAsk: true, why: null, closesAt };
}
