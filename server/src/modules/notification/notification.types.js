/**
 * What a notification is about, and who it is for.
 *
 * One table serves every audience: the buyer's order and parcel updates, the
 * seller's own work, and the admin's desk. The type names the fact; the status
 * inside its data says which step it was, so a new status is a new value,
 * never a new type.
 */
export const NOTIFICATION_TYPE = Object.freeze({
  ORDER_STATUS: 'order_status',
  SHIPMENT_STATUS: 'shipment_status',
  NEW_ORDER: 'new_order',
  SELLER_ORDER_STATUS: 'seller_order_status',
  RETURN_REQUESTED: 'return_requested',
  RETURN_DECIDED: 'return_decided',
  RETURN_ESCALATED: 'return_escalated',
  RETURN_REFUNDED: 'return_refunded',
  RETURN_REFUND_RECORDED: 'return_refund_recorded',
  APPLICATION_SUBMITTED: 'application_submitted',
  APPLICATION_DECIDED: 'application_decided',
  STOCK_OUT: 'stock_out',
  ORDER_EVENT_ADMIN: 'order_event_admin',
  CHAT_MESSAGE: 'chat_message',
});

export const NOTIFICATION_TYPE_VALUES = Object.freeze(Object.values(NOTIFICATION_TYPE));

/**
 * Who the row is for. The client builds the route from this, because the same
 * fact lands on a different screen for a buyer, a seller and an admin: the
 * order is /orders/<id> for the buyer and /seller/orders/<id> for the seller.
 */
export const RECIPIENT_ROLE = Object.freeze({
  CUSTOMER: 'customer',
  SELLER: 'seller',
  ADMIN: 'admin',
});

export const RECIPIENT_ROLE_VALUES = Object.freeze(Object.values(RECIPIENT_ROLE));

/**
 * Whether the email for this notification went out.
 *
 * Most notifications are in-app only: a seller watching their panel does not
 * need a second copy in their inbox, and the buyer's order updates already have
 * one. A row that owes no email says so instead of sitting at "pending" forever.
 */
export const EMAIL_STATUS = Object.freeze({
  NOT_REQUIRED: 'not_required',
  PENDING: 'pending',
  SENT: 'sent',
  FAILED: 'failed',
});

export const EMAIL_STATUS_VALUES = Object.freeze(Object.values(EMAIL_STATUS));
