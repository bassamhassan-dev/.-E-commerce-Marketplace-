import { BadgeCheck, CircleCheck, Clock, PackageX, RotateCcw, TriangleAlert } from 'lucide-react';

import { arabicCount, formatCount, formatMoney } from '../../../lib/format';
import { cn } from '../../../lib/utils';

const TONE = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  danger: 'border-danger/35 bg-danger-tint text-danger',
  link: 'border-link/30 bg-link-tint text-link-deep',
};

/**
 * The first thing on the screen: what is waiting on a person.
 *
 * A dashboard that opens with totals answers "how are we doing"; this strip
 * answers "what do I do now", which is the question that actually stops
 * someone scrolling. It disappears entirely when there is nothing to do, and
 * says so in one line rather than showing five empty boxes.
 */
export function AttentionStrip({ items }) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-link/25 bg-link-tint px-4 py-3">
        <CircleCheck
          className="h-[18px] w-[18px] shrink-0 text-link-deep"
          strokeWidth={2.2}
          aria-hidden="true"
        />
        <p className="font-head text-[12.5px] font-extrabold text-link-deep">
          مفيش حاجة مستنية قرارك دلوقتي. السوق ماشي، والفلوس متطابقة.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="مستني قرارك">
      <ul className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(232px,1fr))]">
        {items.map(({ key, Icon, tone, count, title, detail }) => (
          <li
            key={key}
            className={cn(
              'flex items-center gap-3 rounded-md border px-3.5 py-3',
              TONE[tone] ?? TONE.gold,
            )}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-white/55">
              <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
            </span>

            <div className="min-w-0 flex-1">
              <p className="truncate font-head text-[12px] font-extrabold leading-snug">{title}</p>
              {detail ? <p className="mt-0.5 truncate text-[10.5px] opacity-80">{detail}</p> : null}
            </div>

            <span className="shrink-0 rounded-full bg-white/60 px-2.5 py-1 font-head text-[12.5px] font-extrabold leading-none">
              {count}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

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
