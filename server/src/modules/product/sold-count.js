import { Product } from './product.model.js';

/**
 * The counter behind «الأكثر مبيعاً».
 *
 * A unit counts when the order carrying it reaches delivered, and comes off
 * again if that order is later returned. Nothing else moves it: a cancelled or
 * delivery-failed order never counted, so it has nothing to take back, and the
 * payment status is not read here at all, because cash on delivery is the norm
 * and an order that never arrived is not a sale however it was paid.
 *
 * The write is a pipeline update so the count can never go below zero, even if
 * two paths return the same order: the shelf is a shop window, and a negative
 * number in it would be a bug the whole storefront sees.
 */
export async function countSale({ sellerOrder, direction, session }) {
  const items = sellerOrder?.items ?? [];
  if (items.length === 0) return;

  await Product.bulkWrite(
    items.map((item) => ({
      updateOne: {
        filter: { _id: item.product },
        update: [
          {
            $set: {
              soldCount: {
                $max: [0, { $add: [{ $ifNull: ['$soldCount', 0] }, direction * item.quantity] }],
              },
            },
          },
        ],
      },
    })),
    { session },
  );
}
