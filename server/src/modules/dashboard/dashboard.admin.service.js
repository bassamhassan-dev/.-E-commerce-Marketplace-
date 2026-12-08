import { AuditLog } from '../audit/audit-log.model.js';
import { FEEDBACK_STATUS, Feedback } from '../feedback/feedback.model.js';
import { LEDGER_ACCOUNT } from '../ledger/ledger.accounts.js';
import { ageInDays } from '../ledger/ledger.dues.js';
import {
  PAYMENT_STATUS_VALUES,
  SELLER_ORDER_STATUS,
  SELLER_ORDER_STATUS_VALUES,
} from '../order/order.states.js';
import { SellerOrder } from '../order/seller-order.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { ReturnRequest } from '../return/return.model.js';
import { RETURN_STATUS, RETURN_STATUS_VALUES } from '../return/return.states.js';
import { APPLICATION_STATUS, STORE_STATUS } from '../seller/seller.states.js';
import { SellerProfile } from '../seller/seller-profile.model.js';
import { Store } from '../seller/store.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** An order nobody touched for a day is the first thing an admin should see. */
const STALE_PENDING_HOURS = 24;

/** At or below this many units, a published product is about to stop selling. */
const LOW_STOCK_THRESHOLD = 3;

const ACTIVITY_LIMIT = 8;
const TOP_SELLERS = 5;

/** Orders that still need someone to move them. */
const LIVE = [SELLER_ORDER_STATUS.PENDING, SELLER_ORDER_STATUS.CONFIRMED];

/** The start of a UTC day, the way the reconciliation report counts days. */
function startOfDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function dayKey(date) {
  return startOfDay(date).toISOString().slice(0, 10);
}

/** Every day in the window, with a zero for the days nothing happened on. */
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
      commission: row?.commission ?? 0,
    });
  }

  return series;
}

function countsBy(rows) {
  return new Map(rows.map((row) => [row._id, row.count]));
}

/**
 * The admin's home screen, computed in one place.
 *
 * This is a module of its own because it owns no data: every number here is a
 * question about the marketplace as a whole that no single module could answer
 * alone. The money side is asked of the ledger service rather than re-derived,
 * so this screen can never disagree with the books.
 *
 * Present-tense questions (where are the parcels now, who is waiting for an
 * answer) count every row. Questions about a period (what sold this fortnight)
 * are bounded by the window the screen asked for.
 */
export function createDashboardAdminService({ ledger }) {
  async function overview({ days = 14, now = new Date() } = {}) {
    const from = startOfDay(new Date(now.getTime() - (days - 1) * DAY_MS));
    const staleBefore = new Date(now.getTime() - STALE_PENDING_HOURS * 60 * 60 * 1000);

    const [
      pipelineRows,
      paymentRows,
      trendRows,
      cashRows,
      storeRows,
      applicationRows,
      productRows,
      stockRows,
      returnRows,
      stalePending,
      balances,
      dues,
      activityRows,
      topSellerRows,
    ] = await Promise.all([
      SellerOrder.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$total' } } },
      ]),
      SellerOrder.aggregate([
        { $group: { _id: '$paymentStatus', count: { $sum: 1 }, value: { $sum: '$total' } } },
      ]),
      SellerOrder.aggregate([
        { $match: { createdAt: { $gte: from } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
            orders: { $sum: 1 },
            // The orders whose money is in `value`. A cancelled order still
            // came in, but nothing of it was sold, and a count that included
            // it would not explain the figure printed next to it.
            priced: { $sum: { $cond: [{ $eq: ['$status', SELLER_ORDER_STATUS.CANCELLED] }, 0, 1] } },
            value: {
              $sum: { $cond: [{ $eq: ['$status', SELLER_ORDER_STATUS.CANCELLED] }, 0, '$total'] },
            },
            commission: {
              $sum: {
                $cond: [
                  { $eq: ['$status', SELLER_ORDER_STATUS.CANCELLED] },
                  0,
                  '$commissionAmount',
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Cash in is counted by the day it was collected, not the day it was
      // ordered: the two are different questions, and mixing them hides a
      // courier who is late passing the money on.
      SellerOrder.aggregate([
        { $match: { collectedAt: { $gte: from }, collectedAmount: { $gt: 0 } } },
        { $group: { _id: null, orders: { $sum: 1 }, amount: { $sum: '$collectedAmount' } } },
      ]),
      Store.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      SellerProfile.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, oldest: { $min: '$submittedAt' } } },
      ]),
      Product.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Product.aggregate([
        { $match: { status: PRODUCT_STATUS.PUBLISHED } },
        {
          $project: {
            name: 1,
            slug: 1,
            store: 1,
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
        { $lookup: { from: 'stores', localField: 'store', foreignField: '_id', as: 'shop' } },
        { $unwind: { path: '$shop', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            name: 1,
            slug: 1,
            stock: 1,
            storeName: '$shop.name',
            storeSlug: '$shop.slug',
          },
        },
      ]),
      ReturnRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      SellerOrder.countDocuments({
        status: SELLER_ORDER_STATUS.PENDING,
        createdAt: { $lt: staleBefore },
      }),
      ledger.balances(),
      ledger.duesBySeller(),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(ACTIVITY_LIMIT)
        .populate('actor', 'name')
        .lean(),
      SellerOrder.aggregate([
        {
          $match: {
            createdAt: { $gte: from },
            status: { $ne: SELLER_ORDER_STATUS.CANCELLED },
          },
        },
        {
          $group: {
            _id: '$store',
            orders: { $sum: 1 },
            value: { $sum: '$total' },
            commission: { $sum: '$commissionAmount' },
          },
        },
        { $sort: { value: -1 } },
        { $limit: TOP_SELLERS },
        { $lookup: { from: 'stores', localField: '_id', foreignField: '_id', as: 'shop' } },
        { $unwind: { path: '$shop', preserveNullAndEmptyArrays: true } },
        {
          $project: { orders: 1, value: 1, commission: 1, name: '$shop.name', slug: '$shop.slug' },
        },
      ]),
    ]);

    const pipelineCount = countsBy(pipelineRows);
    const pipelineValue = new Map(pipelineRows.map((row) => [row._id, row.value]));
    const paymentCount = countsBy(paymentRows);
    const paymentValue = new Map(paymentRows.map((row) => [row._id, row.value]));
    const applicationCount = countsBy(applicationRows);
    const productCount = countsBy(productRows);
    const returnCount = countsBy(returnRows);
    const storeCount = countsBy(storeRows);

    const trend = fillDays(trendRows, { from, days });
    const today = trend[trend.length - 1];

    const pendingRow = applicationRows.find((row) => row._id === APPLICATION_STATUS.PENDING);

    const approvals = {
      pending: applicationCount.get(APPLICATION_STATUS.PENDING) ?? 0,
      moreInformationRequired:
        applicationCount.get(APPLICATION_STATUS.MORE_INFORMATION_REQUIRED) ?? 0,
      approved: applicationCount.get(APPLICATION_STATUS.APPROVED) ?? 0,
      rejected: applicationCount.get(APPLICATION_STATUS.REJECTED) ?? 0,
      // Zero is a real answer here (asked for this morning), so only a missing
      // application means "nobody is waiting".
      oldestWaitingDays: pendingRow?.oldest ? ageInDays(pendingRow.oldest, now) : null,
    };

    const lowStock = stockRows
      .filter((row) => row.stock > 0 && row.stock <= LOW_STOCK_THRESHOLD)
      .sort((left, right) => left.stock - right.stock)
      .slice(0, 6)
      .map((row) => ({
        id: String(row._id),
        name: row.name,
        slug: row.slug,
        store: row.storeName ?? null,
        storeSlug: row.storeSlug ?? null,
        stock: row.stock,
      }));

    return {
      generatedAt: now,
      range: { days, from, to: now },
      today: { orders: today.orders, value: today.value },
      totals: {
        orders: trend.reduce((sum, day) => sum + day.orders, 0),
        pricedOrders: trend.reduce((sum, day) => sum + day.priced, 0),
        value: trend.reduce((sum, day) => sum + day.value, 0),
        commission: trend.reduce((sum, day) => sum + day.commission, 0),
        collected: cashRows[0]?.amount ?? 0,
        collectedOrders: cashRows[0]?.orders ?? 0,
        // The platform's own side of the books, read from the ledger itself.
        receivable: Math.max(0, balances[LEDGER_ACCOUNT.COMMISSION_RECEIVABLE] ?? 0),
        revenue: balances[LEDGER_ACCOUNT.COMMISSION_REVENUE] ?? 0,
        platformCash: balances[LEDGER_ACCOUNT.PLATFORM_CASH] ?? 0,
        // What the courier chain is holding for sellers right now.
        owedToSellers: dues.totals.owedToSeller.amount,
        withCourier: dues.totals.withCourier.amount,
        disputed: dues.totals.disputed.amount,
      },
      orders: {
        live: LIVE.reduce((sum, status) => sum + (pipelineCount.get(status) ?? 0), 0),
        stalePending,
      },
      pipeline: SELLER_ORDER_STATUS_VALUES.map((status) => ({
        status,
        count: pipelineCount.get(status) ?? 0,
        value: pipelineValue.get(status) ?? 0,
      })),
      payments: PAYMENT_STATUS_VALUES.map((status) => ({
        status,
        count: paymentCount.get(status) ?? 0,
        value: paymentValue.get(status) ?? 0,
      })),
      trend,
      approvals,
      returns: {
        awaiting:
          (returnCount.get(RETURN_STATUS.REQUESTED) ?? 0) +
          (returnCount.get(RETURN_STATUS.ESCALATED) ?? 0),
        byStatus: RETURN_STATUS_VALUES.map((status) => ({
          status,
          count: returnCount.get(status) ?? 0,
        })),
      },
      stores: {
        total: storeRows.reduce((sum, row) => sum + row.count, 0),
        active: storeCount.get(STORE_STATUS.ACTIVE) ?? 0,
        suspended: storeCount.get(STORE_STATUS.SUSPENDED) ?? 0,
        deactivated: storeCount.get(STORE_STATUS.DEACTIVATED) ?? 0,
      },
      catalog: {
        total: productRows.reduce((sum, row) => sum + row.count, 0),
        published: productCount.get(PRODUCT_STATUS.PUBLISHED) ?? 0,
        draft: productCount.get(PRODUCT_STATUS.DRAFT) ?? 0,
        hidden: productCount.get(PRODUCT_STATUS.HIDDEN) ?? 0,
        outOfStock: stockRows.filter((row) => row.stock === 0).length,
        lowStock,
      },
      topSellers: topSellerRows.map((row) => ({
        id: String(row._id),
        name: row.name ?? null,
        slug: row.slug ?? null,
        orders: row.orders,
        value: row.value,
        commission: row.commission,
      })),
      activity: activityRows.map((row) => ({
        at: row.createdAt,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        actor: row.actor?.name ?? null,
        metadata: row.metadata ?? null,
      })),
    };
  }

  /**
   * The counts the panel's rail shows, read from the same records the home
   * screen counts, so a badge can never disagree with the screen behind it.
   * A screen with no number here has nothing waiting on a person.
   */
  async function badges({ now = new Date() } = {}) {
    const staleBefore = new Date(now.getTime() - STALE_PENDING_HOURS * 60 * 60 * 1000);

    const [applications, returns, stalePending, outOfStock, newMessages] = await Promise.all([
      SellerProfile.countDocuments({ status: APPLICATION_STATUS.PENDING }),
      ReturnRequest.countDocuments({
        status: { $in: [RETURN_STATUS.REQUESTED, RETURN_STATUS.ESCALATED] },
      }),
      SellerOrder.countDocuments({
        status: SELLER_ORDER_STATUS.PENDING,
        createdAt: { $lt: staleBefore },
      }),
      Product.countDocuments({
        status: PRODUCT_STATUS.PUBLISHED,
        variants: { $not: { $elemMatch: { isActive: true, stock: { $gt: 0 } } } },
      }),
      Feedback.countDocuments({ status: FEEDBACK_STATUS.NEW }),
    ]);

    return {
      applications,
      returns,
      orders: stalePending,
      products: outOfStock,
      messages: newMessages,
    };
  }

  return { overview, badges };
}
