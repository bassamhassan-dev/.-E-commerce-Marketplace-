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

  /**
   * The moderation list. A hidden review stays here beside the reason it was
   * hidden, so restoring it is a decision made with that reason in view.
   */
  async function listForAdmin({ status, rating, page = 1, limit = 20 }) {
    const query = {};
    if (status) query.status = status;
    if (rating) query.rating = Number(rating);

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate('customer', 'name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Review.countDocuments(query),
    ]);

    // A review is about an order, and the order is what knows what arrived. The
    // names are read once for the whole page, not once per review.
    const orderIds = reviews.map((review) => review.order);
    const lines = orderIds.length
      ? await SellerOrder.find({ order: { $in: orderIds } })
          .select('order items.name')
          .lean()
      : [];

    const productsByOrder = new Map();
    for (const line of lines) {
      const key = String(line.order);
      const names = productsByOrder.get(key) ?? [];
      for (const item of line.items ?? []) {
        const name = item?.name?.ar || item?.name?.en;
        if (name && !names.includes(name)) names.push(name);
      }
      productsByOrder.set(key, names);
    }

    const items = reviews.map((review) => ({
      ...review.toObject(),
      products: productsByOrder.get(String(review.order)) ?? [],
    }));

    return { items, total };
  }

  /** Hide with a reason, or publish again and clear it. Never a delete. */
  async function moderate({ reviewId, actor, status, reason }) {
    const review = await Review.findById(reviewId);
    if (!review) throw new AppError('NOT_FOUND', 'Review not found');

    if (status === REVIEW_STATUS.HIDDEN) {
      const why = String(reason ?? '').trim();
      if (!why) {
        throw new AppError('VALIDATION_ERROR', 'Say why the review is being hidden', {
          details: [{ field: 'reason', message: 'A reason is required to hide a review' }],
        });
      }

      review.status = REVIEW_STATUS.HIDDEN;
      review.hiddenReason = why;
      review.hiddenBy = actor?._id ?? actor?.id;
      review.hiddenAt = new Date();
    } else {
      review.status = REVIEW_STATUS.PUBLISHED;
      review.hiddenReason = undefined;
      review.hiddenBy = undefined;
      review.hiddenAt = undefined;
    }

    await review.save();
    return review;
  }

  return { create, update, forOrder, forOrders, listForAdmin, moderate };
}
