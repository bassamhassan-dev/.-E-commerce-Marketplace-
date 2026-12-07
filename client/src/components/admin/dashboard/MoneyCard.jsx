import { Banknote, HandCoins, Scale, TriangleAlert, Wallet } from 'lucide-react';

import { useCopy } from '../../../lib/copy';
import { formatMoney } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { Panel } from '../../backoffice/Panel';

/**
 * The money, said in the order a person worries about it: what came in, what
 * the courier is still holding, what is being argued about, and what the
 * platform is owed. Every row names whose money it is, because "revenue" and
 * "receivable" are the same number to nobody.
 */
export function MoneyCard({ totals }) {
  const t = useCopy();
  const rows = [
    {
      key: 'collected',
      label: t('bo.ad.money.collected'),
      hint: t('bo.count.orders', { count: totals.collectedOrders }),
      value: totals.collected,
      Icon: Banknote,
      tone: 'gold',
    },
    {
      key: 'withCourier',
      label: t('bo.ad.money.withCourier'),
      hint: t('bo.ad.money.withCourierHint'),
      value: totals.withCourier,
      Icon: Wallet,
      tone: 'ink',
    },
    {
      key: 'disputed',
      label: t('bo.ad.money.disputed'),
      hint: totals.disputed.amount > 0 ? t('bo.ad.money.needsReview') : t('bo.ad.money.noDispute'),
      value: totals.disputed,
      Icon: TriangleAlert,
      tone: totals.disputed.amount > 0 ? 'danger' : 'muted',
    },
    {
      key: 'receivable',
      label: t('bo.ad.kpi.receivable'),
      hint: t('bo.ad.kpi.receivableHint'),
      value: totals.receivable,
      Icon: HandCoins,
      tone: 'link',
    },
    {
      key: 'revenue',
      label: t('bo.ad.money.revenue'),
      hint: t('bo.ad.money.revenueHint'),
      value: totals.revenue,
      Icon: Scale,
      tone: 'muted',
    },
  ];

  return (
    <Panel title={t('bo.ad.money.title')} hint={t('bo.ad.money.hint')}>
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
