import { money } from '../../shared/money/index.js';
import { serializeOverview } from '../seller/seller.serializer.js';

/**
 * The dashboard payloads, with every amount carrying its currency.
 *
 * The services work in piasters because that is what the database stores; this
 * is the one place that turns those numbers into the shape the API promises, so
 * a screen never has to know the unit or the currency.
 */
export function serializeAdminDashboard(report) {
  return {
    generatedAt: report.generatedAt,
    range: { days: report.range.days, from: report.range.from, to: report.range.to },
    today: { orders: report.today.orders, value: money(report.today.value) },
    totals: {
      orders: report.totals.orders,
      pricedOrders: report.totals.pricedOrders,
      value: money(report.totals.value),
      commission: money(report.totals.commission),
      collected: money(report.totals.collected),
      collectedOrders: report.totals.collectedOrders,
      receivable: money(report.totals.receivable),
      revenue: money(report.totals.revenue),
      platformCash: money(report.totals.platformCash),
      owedToSellers: money(report.totals.owedToSellers),
      withCourier: money(report.totals.withCourier),
      disputed: money(report.totals.disputed),
    },
    orders: { live: report.orders.live, stalePending: report.orders.stalePending },
    pipeline: report.pipeline.map((row) => ({
      status: row.status,
      count: row.count,
      value: money(row.value),
    })),
    payments: report.payments.map((row) => ({
      status: row.status,
      count: row.count,
      value: money(row.value),
    })),
    trend: report.trend.map((day) => ({
      date: day.date,
      orders: day.orders,
      value: money(day.value),
      commission: money(day.commission),
    })),
    approvals: report.approvals,
    returns: report.returns,
    stores: report.stores,
    catalog: {
      total: report.catalog.total,
      published: report.catalog.published,
      draft: report.catalog.draft,
      hidden: report.catalog.hidden,
      outOfStock: report.catalog.outOfStock,
      lowStock: report.catalog.lowStock,
    },
    topSellers: report.topSellers.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      orders: row.orders,
      value: money(row.value),
      commission: money(row.commission),
    })),
    activity: report.activity.map((row) => ({
      at: row.at,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      actor: row.actor,
      metadata: row.metadata,
    })),
  };
}

/**
 * The seller's dashboard reuses the overview the panel already had, serialized
 * by the module that owns it, and adds only what a home screen brings.
 */
export function serializeSellerDashboard(report) {
  return {
    generatedAt: report.generatedAt,
    range: { days: report.range.days, from: report.range.from, to: report.range.to },
    store: report.store,
    overview: serializeOverview(report.overview),
    today: { orders: report.today.orders, value: money(report.today.value) },
    totals: {
      orders: report.totals.orders,
      pricedOrders: report.totals.pricedOrders,
      value: money(report.totals.value),
      collected: money(report.totals.collected),
      collectedOrders: report.totals.collectedOrders,
      commissionOwed: money(report.totals.commissionOwed ?? 0),
    },
    trend: report.trend.map((day) => ({
      date: day.date,
      orders: day.orders,
      value: money(day.value),
    })),
    topProducts: report.topProducts.map((row) => ({
      sku: row.sku,
      name: row.name,
      image: row.image,
      quantity: row.quantity,
      value: money(row.value),
    })),
    recentOrders: report.recentOrders.map((order) => ({
      id: order.id,
      number: order.number,
      status: order.status,
      total: money(order.total),
      items: order.items,
      customer: order.customer,
      createdAt: order.createdAt,
    })),
    catalog: report.catalog,
  };
}
