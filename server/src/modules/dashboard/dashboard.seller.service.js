import { SELLER_ORDER_STATUS } from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** At or below this many units, a published product is about to stop selling. */
const LOW_STOCK_THRESHOLD = 3;

const TOP_PRODUCTS = 5;
const RECENT_ORDERS = 5;

function startOfDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function dayKey(date) {
  return startOfDay(date).toISOString().slice(0, 10);
}

function fillDays(rows, { from, days }) {
  const byDay = new Map(rows.map((row) => [row._id, row]));
  const series = [];

  for (let index = 0; index < days; index += 1) {
    const date = dayKey(new Date(from.getTime() + index * DAY_MS));
    const row = byDay.get(date);

    series.push({
      date,
      orders: row?.orders ?? 0,
      priced: row?.priced ?? 0,
      value: row?.value ?? 0,
    });
  }

  return series;
}

/**
 * The seller's home screen: what the shop did, and what it owes the shop's
 * owner right now.
 *
 * The counts a shop owner checks every morning (orders by state, what is
 * waiting on them, stock, money the courier is holding) already have one home
 * in the seller service, and this screen asks for them there rather than
 * counting the same rows a second way. What is added here is the part only a
 * home screen needs: the shape of the last weeks, the products that moved, and
 * the orders that just came in.
 */
export function createDashboardSellerService({ seller, ledger }) {
  async function overview({ user, store, days = 14, now = new Date() } = {}) {
    const from = startOfDay(new Date(now.getTime() - (days - 1) * DAY_MS));

    const [counts, trendRows, cashRows, topProductRows, recentOrders, stockRows] =
      await Promise.all([
        seller.overview({ user, store }),
        SellerOrder.aggregate([
          { $match: { store: store._id, createdAt: { $gte: from } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
              orders: { $sum: 1 },
              // The orders whose money is in `value`: a cancelled order still
              // came in, but nothing of it was sold.
              priced: {
                $sum: { $cond: [{ $eq: ['$status', SELLER_ORDER_STATUS.CANCELLED] }, 0, 1] },
              },
              value: {
                $sum: { $cond: [{ $eq: ['$status', SELLER_ORDER_STATUS.CANCELLED] }, 0, '$total'] },
              },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        SellerOrder.aggregate([
          {
            $match: {
              store: store._id,
              collectedAt: { $gte: from },
              collectedAmount: { $gt: 0 },
            },
          },
          { $group: { _id: null, orders: { $sum: 1 }, amount: { $sum: '$collectedAmount' } } },
        ]),
        SellerOrder.aggregate([
          {
            $match: {
              store: store._id,
              createdAt: { $gte: from },
              status: { $ne: SELLER_ORDER_STATUS.CANCELLED },
            },
          },
          { $unwind: '$items' },
          {
            $group: {
              _id: '$items.sku',
              name: { $last: '$items.name' },
              image: { $last: '$items.image' },
              quantity: { $sum: '$items.quantity' },
              value: { $sum: '$items.lineTotal' },
            },
          },
          { $sort: { quantity: -1, value: -1 } },
          { $limit: TOP_PRODUCTS },
        ]),
        SellerOrder.find({ store: store._id })
          .sort({ createdAt: -1 })
          .limit(RECENT_ORDERS)
          .select('number order status total createdAt items shippingAddress.recipientName')
          .populate('order', 'number')
          .lean(),
        Product.aggregate([
          { $match: { store: store._id, status: PRODUCT_STATUS.PUBLISHED } },
          {
            $project: {
              name: 1,
              slug: 1,
              stock: {
                $sum: {
                  $map: {
                    input: {
                      $filter: {
                        input: '$variants',
                        as: 'variant',
                        cond: { $eq: ['$$variant.isActive', true] },
                      },
                    },
                    as: 'variant',
                    in: '$$variant.stock',
                  },
                },
              },
            },
          },
        ]),
      ]);

    // What the shop owes the platform, read from the ledger's own entries
    // rather than recomputed from orders, so it matches the statement.
    const commissionOwed = await ledger.receivableFor({ seller: user.id ?? user._id });

    const trend = fillDays(trendRows, { from, days });
    const today = trend[trend.length - 1];

    return {
      generatedAt: now,
      range: { days, from, to: now },
      store: {
        id: String(store._id),
        name: store.name,
        slug: store.slug,
        status: store.status,
        shippingCompanies: store.shippingCompanies?.length ?? 0,
      },
      overview: counts,
      today: { orders: today.orders, value: today.value },
      totals: {
        orders: trend.reduce((sum, day) => sum + day.orders, 0),
        pricedOrders: trend.reduce((sum, day) => sum + day.priced, 0),
        value: trend.reduce((sum, day) => sum + day.value, 0),
        commissionOwed,
        collected: cashRows[0]?.amount ?? 0,
        collectedOrders: cashRows[0]?.orders ?? 0,
      },
      trend,
      topProducts: topProductRows.map((row) => ({
        sku: row._id,
        name: row.name,
        image: row.image ?? null,
        quantity: row.quantity,
        value: row.value,
      })),
      recentOrders: recentOrders.map((order) => ({
        id: String(order._id),
        // The customer's number, not this shop's slice of it: the seller
        // looks for the order they were told about, not for the line item.
        number: order.order?.number ?? order.number,
        status: order.status,
        total: order.total,
        items: order.items.reduce((sum, item) => sum + item.quantity, 0),
        customer: order.shippingAddress?.recipientName ?? null,
        createdAt: order.createdAt,
      })),
      catalog: {
        outOfStock: stockRows.filter((row) => row.stock === 0).length,
        lowStock: stockRows
          .filter((row) => row.stock > 0 && row.stock <= LOW_STOCK_THRESHOLD)
          .sort((left, right) => left.stock - right.stock)
          .slice(0, 6)
          .map((row) => ({
            id: String(row._id),
            name: row.name,
            slug: row.slug,
            stock: row.stock,
          })),
      },
    };
  }

  return { overview };
}
