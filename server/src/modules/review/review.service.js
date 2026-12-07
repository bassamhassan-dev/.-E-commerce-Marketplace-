import { AppError } from '../../shared/errors/app-error.js';
import { Order } from '../order/order.model.js';
import { SELLER_ORDER_STATUS, computeParentStatus } from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { Store } from '../seller/store.model.js';
import { Review } from './review.model.js';
import { REVIEW_STATUS } from './review.states.js';

function idOf(value) {
  return value?._id ?? value;
}

export function createReviewService() {
  /**
   * The order a review has to prove, and the parcel that has to have arrived.
   *
   * The parent order has no status of its own, so it is computed from its live
   * parts exactly the way every other read computes it: a basket with one part
   * delivered and one part cancelled is a delivered order, and one part still on
   * the way is not. A stranger's order answers 404, not 403.
   */
  async function deliveredOrder({ customer, orderId }) {
    const order = await Order.findOne({ _id: orderId, customer });
    if (!order) throw new AppError('NOT_FOUND', 'Order not found');

    const sellerOrders = await SellerOrder.find({ order: order._id }).select('status store');
    const live = sellerOrders.filter(
      (sellerOrder) => sellerOrder.status !== SELLER_ORDER_STATUS.CANCELLED,
    );

    if (computeParentStatus(live.map((sellerOrder) => sellerOrder.status)) !== SELLER_ORDER_STATUS.DELIVERED) {
      throw new AppError(
        'REVIEW_NOT_ALLOWED',
        'You can review this order after every part of it is delivered',
      );
    }

    return { order, sellerOrders: live };
  }

  async function create({ user, input }) {
    const customer = idOf(user);
    const { order, sellerOrders } = await deliveredOrder({ customer, orderId: input.orderId });

    const stores = await Store.find({
      _id: { $in: sellerOrders.map((sellerOrder) => sellerOrder.store) },
    }).select('name');

    try {
      return await Review.create({
        order: order._id,
        customer,
        rating: input.rating,
        comment: input.comment,
        orderNumber: order.number,
        itemsCount: order.itemsCount,
        stores: stores.map((store) => store._id),
        storeNames: stores.map((store) => store.name),
      });
    } catch (error) {
      // The unique index is the judge, not a read before the write: two taps on
      // "send" cannot make two reviews for one order.
      if (error?.code === 11000) {
        throw new AppError(
          'REVIEW_ALREADY_EXISTS',
          'You already reviewed this order; edit your review instead',
        );
      }

      throw error;
    }
  }

  /**
   * The buyer's own words, editable. A hidden review is not editable: editing it
   * would republish it, and lifting a moderation decision is the admin's call,
   * not a side effect of a typo fix.
   */
  async function update({ user, reviewId, input }) {
    const review = await Review.findOne({ _id: reviewId, customer: idOf(user) });
    if (!review) throw new AppError('NOT_FOUND', 'Review not found');

    if (review.status !== REVIEW_STATUS.PUBLISHED) {
      throw new AppError(
        'REVIEW_NOT_EDITABLE',
        'This review was hidden and can no longer be edited',
      );
    }

    if (input.rating !== undefined) review.rating = input.rating;
    if (input.comment !== undefined) review.comment = input.comment ?? undefined;
    review.editedAt = new Date();

    await review.save();

    return review;
  }

  /** The buyer's review of one order, or null. */
  async function forOrder({ customer, orderId }) {
    return Review.findOne({ customer: idOf(customer), order: orderId }).populate('customer', 'name');
  }

  /** The buyer's reviews across the orders on one page, keyed by order id. */
  async function forOrders({ customer, orderIds }) {
    const reviews = await Review.find({ customer: idOf(customer), order: { $in: orderIds } })
      .populate('customer', 'name');

    const byOrder = new Map();
    for (const review of reviews) byOrder.set(String(review.order), review);

    return byOrder;
  }

  return { create, update, forOrder, forOrders };
}
