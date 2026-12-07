/**
 * A review is published the moment the buyer writes it. Hiding is a moderation
 * decision kept as its own state, with who hid it and why, so a hidden review is
 * never deleted and the reason is not lost - the same rule the catalog follows
 * for a hidden product.
 */
export const REVIEW_STATUS = Object.freeze({
  PUBLISHED: 'published',
  HIDDEN: 'hidden',
});

export const REVIEW_STATUS_VALUES = Object.freeze(Object.values(REVIEW_STATUS));

export const MIN_RATING = 1;
export const MAX_RATING = 5;
