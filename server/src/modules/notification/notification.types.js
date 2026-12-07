/**
 * What a notification is about. The type names the fact; the status inside its
 * data says which step it was, so a new status is a new value, never a new type.
 */
export const NOTIFICATION_TYPE = Object.freeze({
  ORDER_STATUS: 'order_status',
  SHIPMENT_STATUS: 'shipment_status',
});

export const NOTIFICATION_TYPE_VALUES = Object.freeze(Object.values(NOTIFICATION_TYPE));

/**
 * Whether the email for this notification went out. In-app delivery is the row
 * itself, so it needs no state: it exists, so the customer has it.
 */
export const EMAIL_STATUS = Object.freeze({
  PENDING: 'pending',
  SENT: 'sent',
  FAILED: 'failed',
});

export const EMAIL_STATUS_VALUES = Object.freeze(Object.values(EMAIL_STATUS));
