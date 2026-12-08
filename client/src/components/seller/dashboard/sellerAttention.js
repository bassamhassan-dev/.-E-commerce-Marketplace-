import { ClipboardCheck, PackageX, RotateCcw, TriangleAlert, Truck } from 'lucide-react';

import { formatCount, formatMoney } from '../../../lib/format';

/**
 * What is waiting on the shop owner, in the order it costs them money.
 *
 * The strip is the first thing on the screen because a seller opens the panel
 * with a question, not with curiosity: what has to happen today for the shop to
 * keep moving. Approvals come first because a customer is waiting, then orders
 * that are ready to leave, then stock that is selling nothing.
 */
export function sellerAttention(dashboard, t) {
  const { overview, catalog } = dashboard;
  const { money } = overview;
  const { needsAction } = overview.orders;
  const items = [];

  if (needsAction.toConfirm > 0) {
    items.push({
      key: 'confirm',
      href: '/seller/orders',
      Icon: ClipboardCheck,
      tone: 'gold',
      count: formatCount(needsAction.toConfirm),
      title: t('bo.count.toConfirm', { count: needsAction.toConfirm }),
      detail: t('bo.att.confirmDetail'),
    });
  }

  if (needsAction.toShip > 0) {
    items.push({
      key: 'ship',
      href: '/seller/orders',
      Icon: Truck,
      tone: 'link',
      count: formatCount(needsAction.toShip),
      title: t('bo.count.toShip', { count: needsAction.toShip }),
      detail: t('bo.att.shipDetail'),
    });
  }

  if (overview.returns.awaitingDecision > 0) {
    items.push({
      key: 'returns',
      href: '/seller/returns',
      Icon: RotateCcw,
      tone: 'danger',
      count: formatCount(overview.returns.awaitingDecision),
      title: t('bo.count.returnDecision', { count: overview.returns.awaitingDecision }),
      detail: t('bo.att.returnDetail'),
    });
  }

  if (money.disputed.total.amount > 0) {
    items.push({
      key: 'disputed',
      href: '/seller/orders',
      Icon: TriangleAlert,
      tone: 'danger',
      count: formatMoney(money.disputed.total, { compact: true }),
      title: t('bo.att.disputed'),
      detail: t('bo.att.disputedDetail'),
    });
  }

  if (catalog.outOfStock > 0) {
    items.push({
      key: 'stock',
      href: '/seller/products',
      Icon: PackageX,
      tone: 'gold',
      count: formatCount(catalog.outOfStock),
      title: t('bo.count.publishedOut', { count: catalog.outOfStock }),
      detail: t('bo.att.stockDetail'),
    });
  }

  return items;
}
