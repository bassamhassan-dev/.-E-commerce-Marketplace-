import { useCopy } from '../../../lib/copy';
import { formatCount } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { ORDER_FLOW, ORDER_OFF_FLOW, orderStatus } from '../../../lib/orderStatus';
import { Empty, Panel } from '../../backoffice/Panel';

const TONE_DOT = {
  gold: 'bg-gold text-ink',
  link: 'bg-link-tint text-link-deep',
  tint: 'bg-surface2 text-body',
  muted: 'bg-surface2 text-muted',
  danger: 'bg-danger-tint text-danger',
  crimson: 'bg-danger-tint text-danger',
};

/** Where the shop's orders are standing, and how many are standing still. */
export function OrdersByStatus({ overview }) {
  const t = useCopy();
  const { byStatus, total, needsAction } = overview.orders;
  const rows = ORDER_FLOW.map((status) => ({ status, count: byStatus[status] ?? 0 }));
  const waiting = needsAction.toConfirm + needsAction.toShip;
  const offFlow = ORDER_OFF_FLOW.reduce((sum, status) => sum + (byStatus[status] ?? 0), 0);

  return (
    <Panel
      title={t('bo.dash.ordersWhere')}
      hint={
        total > 0
          ? t('bo.dash.ordersMove', {
              waiting: t('bo.count.waitingMove', { count: waiting }),
              total: t('bo.count.orders', { count: total }),
            })
          : t('bo.dash.ordersNone')
      }
    >
      {total === 0 ? (
        <Empty
          Icon={orderStatus('pending').Icon}
          title={t('bo.dash.ordersEmpty')}
          hint={t('bo.dash.ordersEmptyHint')}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-2.5">
            {rows.map((row) => {
              const meta = orderStatus(row.status);
              const Icon = meta.Icon;
              // The row's share of every order the shop has, so the bar
              // answers "how much of my work is standing here" and an empty
              // row is visibly empty.
              const share = Math.round((row.count / total) * 100);

              return (
                <li key={row.status} className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'grid h-7 w-7 shrink-0 place-items-center rounded-sm',
                      TONE_DOT[meta.tone] ?? TONE_DOT.muted,
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="h-[14px] w-[14px]" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                        {meta.label}
                      </p>
                      <p className="shrink-0 font-head text-[12.5px] font-extrabold text-body">
                        {formatCount(row.count)}
                      </p>
                    </div>
                    <span className="mt-1 flex h-1.5 overflow-hidden rounded-pill bg-line/70">
                      <span
                        className={cn(
                          'h-full rounded-pill',
                          row.count > 0 ? 'bg-gold' : 'bg-transparent',
                        )}
                        style={{ width: `${share}%` }}
                      />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {offFlow > 0 ? (
            <p className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted">
              {t('bo.dash.offFlow', {
                cancelled: formatCount(byStatus.cancelled ?? 0),
                failed: formatCount(byStatus.delivery_failed ?? 0),
                returned: formatCount(byStatus.returned ?? 0),
              })}
            </p>
          ) : null}
        </>
      )}
    </Panel>
  );
}
