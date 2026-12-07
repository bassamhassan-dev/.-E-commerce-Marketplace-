import { Store } from 'lucide-react';

import { useCopy } from '../../../lib/copy';
import { formatCount, formatMoney } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';

/**
 * Who is selling.
 *
 * Ranked by value because that is the question ("which shop carries the
 * marketplace"), with the order count beside it so a shop with a few large
 * orders does not read the same as one with many small ones.
 */
export function TopSellersCard({ rows, rangeDays }) {
  const t = useCopy();
  const peak = Math.max(...rows.map((row) => row.value.amount), 1);

  return (
    <Panel
      title={t('bo.ad.top.title')}
      hint={rows.length ? t('bo.ad.top.hint', { days: formatCount(rangeDays) }) : null}
    >
      {rows.length === 0 ? (
        <Empty Icon={Store} title={t('bo.ad.top.emptyTitle')} hint={t('bo.ad.top.emptyHint')} />
      ) : (
        <ol className="flex flex-col gap-2.5">
          {rows.map((row, index) => (
            <li key={row.id} className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-pill bg-surface2 font-head text-[11px] font-extrabold text-muted"
              >
                {formatCount(index + 1)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                    {row.name ?? t('bo.ad.top.unnamed')}
                  </p>
                  <p className="shrink-0 font-head text-[12.5px] font-extrabold text-body">
                    {formatMoney(row.value, { compact: true })}
                  </p>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-pill bg-surface2">
                    <span
                      className="block h-full rounded-pill bg-link"
                      style={{ width: `${Math.round((row.value.amount / peak) * 100)}%` }}
                    />
                  </span>
                  <span className="shrink-0 text-[10.5px] text-muted">
                    {t('bo.count.orders', { count: row.orders })}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
