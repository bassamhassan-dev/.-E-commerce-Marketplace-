import { AppError } from '../../shared/errors/app-error.js';

/**
 * Where the parcel is on the road, in our words, as opposed to where the order
 * is in the business process.
 *
 * The two are deliberately separate. A courier's page saying "delivered" does
 * not mean cash was collected, and only the seller's own transition writes the
 * delivery, the collection and the ledger entries that come with it. This
 * vocabulary exists so the buyer can watch the parcel without the tracking feed
 * ever becoming a second source of truth for money.
 */
export const TRACKING_STATUS = Object.freeze({
  PICKED_UP: 'picked_up',
  IN_TRANSIT: 'in_transit',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED: 'delivered',
  DELIVERY_FAILED: 'delivery_failed',
  RETURNED_TO_SENDER: 'returned_to_sender',
});

export const TRACKING_STATUS_VALUES = Object.freeze(Object.values(TRACKING_STATUS));

/** A parcel that reached one of these is finished, and the trail stays closed. */
export const FINAL_TRACKING_STATUSES = Object.freeze([
  TRACKING_STATUS.DELIVERED,
  TRACKING_STATUS.RETURNED_TO_SENDER,
]);

/** The seller order states in which a parcel exists and can still move. */
export const TRACKING_OPEN_ORDER_STATUSES = Object.freeze(['shipped', 'delivery_failed']);

export function isFinalTrackingStatus(status) {
  return FINAL_TRACKING_STATUSES.includes(status);
}

export function assertTrackingOpen(shipment) {
  if (shipment?.trackingStatus && isFinalTrackingStatus(shipment.trackingStatus)) {
    throw new AppError(
      'INVALID_STATE_TRANSITION',
      `This parcel is already marked ${shipment.trackingStatus.replaceAll('_', ' ')}, the trail is closed`,
    );
  }
}
