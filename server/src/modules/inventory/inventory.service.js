import { InventoryMovement } from './inventory.model.js';

/**
 * The only writer of inventory movements. A stock change and its movement are
 * written in the same transaction by the caller, so the history can never
 * disagree with the count.
 */
export function createInventoryService() {
  async function record({
    store,
    product,
    variantId,
    sku,
    delta,
    stockAfter,
    reason,
    note,
    actor,
    session,
  }) {
    const [movement] = await InventoryMovement.create(
      [
        {
          store,
          product,
          variantId,
          sku,
          delta,
          stockAfter,
          reason,
          note,
          actor: actor?.id ?? actor?._id,
          actorRole: actor?.role,
        },
      ],
      { session },
    );

    return movement;
  }

  function listForProduct({ productId, page, limit }) {
    return InventoryMovement.find({ product: productId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
  }

  function countForProduct(productId) {
    return InventoryMovement.countDocuments({ product: productId });
  }

  return { record, listForProduct, countForProduct };
}
