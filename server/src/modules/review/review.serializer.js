/**
 * What a review says about its author: a first name and an initial, never the
 * full name and never the email. A review can be shown beside an order, and the
 * buyer did not agree to publish their identity with it.
 */
function publicName(user) {
  const name = String(user?.name ?? '').trim();
  if (!name) return 'عميل دكان';

  const [first, second] = name.split(/\s+/);
  return second ? `${first} ${second.slice(0, 1)}.` : first;
}

/** A review as it is shown beside an order. */
export function serializeReview(review) {
  if (!review) return null;

  return {
    id: String(review._id),
    rating: review.rating,
    comment: review.comment ?? null,
    author: publicName(review.customer),
    createdAt: review.createdAt,
    editedAt: review.editedAt ?? null,
  };
}

/**
 * The buyer's own review, with the order it belongs to and its moderation state:
 * the order screen needs the id to edit it, and needs to know that an admin hid
 * it rather than silently showing it as gone.
 */
export function serializeOwnReview(review) {
  if (!review) return null;

  return {
    ...serializeReview(review),
    orderId: String(review.order),
    orderNumber: review.orderNumber,
    status: review.status,
  };
}

/**
 * A review as the moderation desk reads it: who wrote it, which order it is
 * about, and what happened to it. The public name rule exists to protect a
 * buyer from the storefront, not from the desk answering a complaint.
 */
export function serializeAdminReview(review) {
  if (!review) return null;

  return {
    id: String(review._id),
    rating: review.rating,
    comment: review.comment ?? null,
    author: review.customer?.name ?? null,
    email: review.customer?.email ?? null,
    orderNumber: review.orderNumber,
    // What the review is about: the products that arrived, not a count of lines.
    products: review.products ?? [],
    storeNames: review.storeNames ?? [],
    status: review.status,
    hiddenReason: review.hiddenReason ?? null,
    hiddenAt: review.hiddenAt ?? null,
    createdAt: review.createdAt,
    editedAt: review.editedAt ?? null,
  };
}
