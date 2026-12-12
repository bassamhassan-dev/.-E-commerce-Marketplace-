import { BadgeCheck, Clock, PackageX, RotateCcw, TriangleAlert } from 'lucide-react';

import { formatCount, formatMoney } from '../../../lib/format';

/**
 * The strip's contents, built from the numbers the server already sent.
 *
 * Kept beside the strip so the copy and the ordering of "what matters most"
 * live in one place: an admin sees approvals first, then money that is being
 * argued about, then work that has gone quiet. `t` comes from the screen, so
 * the strip reads in the panel's language.
 */
export function attentionItems(dashboard, t) {
  const { approvals, returns, orders, totals, catalog } = dashboard;
  const items = [];

  if (approvals.pending > 0) {
    items.push({
      key: 'approvals',
      href: '/admin/applications',
      Icon: BadgeCheck,
      tone: 'gold',
      count: formatCount(approvals.pending),
      title: t('bo.ad.att.approvals', { count: approvals.pending }),
      detail:
        approvals.oldestWaitingDays === null
          ? null
          : t('bo.ad.att.oldest', { count: approvals.oldestWaitingDays }),
    });
  }

  if (totals.disputed.amount > 0) {
    items.push({
      key: 'disputed',
      href: '/admin/orders',
      Icon: TriangleAlert,
      tone: 'danger',
      count: formatMoney(totals.disputed, { compact: true }),
      title: t('bo.ad.att.disputed'),
      detail: t('bo.ad.att.disputedDetail'),
    });
  }

  if (orders.stalePending > 0) {
    items.push({
      key: 'stale',
      href: '/admin/orders',
      Icon: Clock,
      tone: 'gold',
      count: formatCount(orders.stalePending),
      title: t('bo.ad.att.stale'),
      detail: t('bo.ad.att.staleDetail'),
    });
  }

  if (returns.awaiting > 0) {
    items.push({
      key: 'returns',
      href: '/admin/returns',
      Icon: RotateCcw,
      tone: 'link',
      count: formatCount(returns.awaiting),
      title: t('bo.ad.att.returns'),
      detail: t('bo.ad.att.returnsDetail'),
    });
  }

  if (catalog.outOfStock > 0) {
    items.push({
      key: 'stock',
      href: '/admin/products',
      Icon: PackageX,
      tone: 'danger',
      count: formatCount(catalog.outOfStock),
      title: t('bo.ad.att.stock'),
      detail: t('bo.ad.att.stockDetail'),
    });
  }

  return items;
}
