import { Banknote, HandCoins, Scale, TriangleAlert, Wallet } from 'lucide-react';

import { formatCount, formatMoney } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { Panel } from '../../backoffice/Panel';

/**
 * The money, said in the order a person worries about it: what came in, what
 * the courier is still holding, what is being argued about, and what the
 * platform is owed. Every row names whose money it is, because "revenue" and
 * "receivable" are the same number to nobody.
 */
export function MoneyCard({ totals }) {
  const rows = [
    {
      key: 'collected',
      label: 'كاش اتحصّل في الفترة',
      hint: `${formatCount(totals.collectedOrders)} طلب`,
      value: totals.collected,
      Icon: Banknote,
      tone: 'gold',
    },
    {
      key: 'withCourier',
      label: 'مع شركة الشحن للبائعين',
      hint: 'متحصّل ولسه ماوصلش للبائع',
      value: totals.withCourier,
      Icon: Wallet,
      tone: 'ink',
    },
    {
      key: 'disputed',
      label: 'متنازع عليه',
      hint: totals.disputed.amount > 0 ? 'محتاج مراجعة' : 'مفيش خلاف',
      value: totals.disputed,
      Icon: TriangleAlert,
      tone: totals.disputed.amount > 0 ? 'danger' : 'muted',
    },
    {
      key: 'receivable',
      label: 'عمولة مستحقة للمنصة',
      hint: 'مديونية على البائعين، من الدفتر',
      value: totals.receivable,
      Icon: HandCoins,
      tone: 'link',
    },
    {
      key: 'revenue',
      label: 'دخل المنصة المسجّل',
      hint: 'من قيود العمولة في الدفتر',
      value: totals.revenue,
      Icon: Scale,
      tone: 'muted',
    },
  ];

  return (
    <Panel title="الفلوس" hint="من دفتر القيود نفسه، مش محسوبة تاني على الشاشة">
      <ul className="flex flex-col">
        {rows.map((row, index) => {
          const Icon = row.Icon;

          return (
            <li
              key={row.key}
              className={cn(
                'flex items-center gap-2.5 py-2',
                index > 0 && 'border-t border-line',
              )}
            >
              <span
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-sm',
                  row.tone === 'danger' && 'bg-danger-tint text-danger',
                  row.tone === 'gold' && 'bg-gold-tint text-gold-deep',
                  row.tone === 'ink' && 'bg-ink text-gold',
                  row.tone === 'link' && 'bg-link-tint text-link-deep',
                  row.tone === 'muted' && 'bg-surface2 text-muted',
                )}
                aria-hidden="true"
              >
                <Icon className="h-[14px] w-[14px]" strokeWidth={2} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                  {row.label}
                </p>
                <p className="truncate text-[10.5px] text-muted">{row.hint}</p>
              </div>

              <p className="shrink-0 font-head text-[13px] font-extrabold text-body">
                {formatMoney(row.value, { compact: true })}
              </p>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
