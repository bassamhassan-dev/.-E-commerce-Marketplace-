/**
 * Publishing is the seller's decision, hiding is the admin's.
 *
 * draft     : the seller is still building it, nobody else can see it
 * published : live in the catalog (and only while the store is active)
 * hidden    : an admin took it down for a reason; the seller cannot undo that
 *
 * A hidden product is locked to the seller on purpose: otherwise a seller could
 * edit the listing an admin just took down, or unpublish and republish it to
 * get around the decision.
 */
export const PRODUCT_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  HIDDEN: 'hidden',
});

export const PRODUCT_STATUS_VALUES = Object.freeze(Object.values(PRODUCT_STATUS));

export const SELLER_PRODUCT_TRANSITIONS = Object.freeze({
  [PRODUCT_STATUS.DRAFT]: [PRODUCT_STATUS.PUBLISHED],
  [PRODUCT_STATUS.PUBLISHED]: [PRODUCT_STATUS.DRAFT],
  [PRODUCT_STATUS.HIDDEN]: [],
});

export const ADMIN_PRODUCT_TRANSITIONS = Object.freeze({
  [PRODUCT_STATUS.DRAFT]: [],
  [PRODUCT_STATUS.PUBLISHED]: [PRODUCT_STATUS.HIDDEN],
  [PRODUCT_STATUS.HIDDEN]: [PRODUCT_STATUS.PUBLISHED],
});

/** States a seller may still edit. */
export const EDITABLE_PRODUCT_STATUSES = Object.freeze([
  PRODUCT_STATUS.DRAFT,
  PRODUCT_STATUS.PUBLISHED,
]);
