import { BadgeCheck, Clock, PackageX, RotateCcw, TriangleAlert } from 'lucide-react';

import { arabicCount, formatCount, formatMoney } from '../../../lib/format';

/**
 * The strip's contents, built from the numbers the server already sent.
 *
 * Kept beside the strip so the copy and the ordering of "what matters most"
 * live in one place: an admin sees approvals first, then money that is being
 * argued about, then work that has gone quiet.
 */
export function attentionItems(dashboard) {
  const { approvals, returns, orders, totals, catalog } = dashboard;
  const items = [];

  if (approvals.pending > 0) {
    items.push({
      key: 'approvals',
      Icon: BadgeCheck,
      tone: 'gold',
      count: formatCount(approvals.pending),
      title: arabicCount(approvals.pending, {
        one: 'طلب بائع مستني موافقة',
        two: 'طلبين بائعين مستنيين موافقة',
        few: 'طلبات بائعين مستنيين موافقة',
        many: 'طلب بائع مستني موافقة',
      }),
      detail:
        approvals.oldestWaitingDays === null
          ? null
          : `أقدمهم مستني من ${arabicCount(approvals.oldestWaitingDays, { one: 'يوم', two: 'يومين', few: 'أيام', many: 'يوم' })}`,
    });
  }

  if (totals.disputed.amount > 0) {
    items.push({
      key: 'disputed',
      Icon: TriangleAlert,
      tone: 'danger',
      count: formatMoney(totals.disputed, { compact: true }),
      title: 'متنازع عليه مع شركة شحن',
      detail: 'محتاج مراجعة قبل ما يتطابق',
    });
  }

  if (orders.stalePending > 0) {
    items.push({
      key: 'stale',
      Icon: Clock,
      tone: 'gold',
      count: formatCount(orders.stalePending),
      title: 'طلب مستني تأكيد أكتر من يوم',
      detail: 'البائع ماردش على الطلب',
    });
  }

  if (returns.awaiting > 0) {
    items.push({
      key: 'returns',
      Icon: RotateCcw,
      tone: 'link',
      count: formatCount(returns.awaiting),
      title: 'استرجاع مستني قرار',
      detail: 'بين البائع والعميل',
    });
  }

  if (catalog.outOfStock > 0) {
    items.push({
      key: 'stock',
      Icon: PackageX,
      tone: 'danger',
      count: formatCount(catalog.outOfStock),
      title: 'منتج منشور وخلص مخزونه',
      detail: 'بيظهر للعميل ومش بيتشترى',
    });
  }

  return items;
}
