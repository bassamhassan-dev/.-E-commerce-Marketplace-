import { ShoppingBag } from 'lucide-react';

import { useCopy } from '../../../lib/copy';
import { formatMoney, nameOf, timeAgo } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { orderStatus } from '../../../lib/orderStatus';
import { Empty, Panel } from '../../backoffice/Panel';

const CHIP = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  link: 'border-link/30 bg-link-tint text-link-deep',
  tint: 'border-line bg-surface2 text-body',
  muted: 'border-line bg-surface2 text-muted',
  danger: 'border-danger/35 bg-danger-tint text-danger',
  crimson: 'border-danger/35 bg-danger-tint text-danger',
};

/** The last few orders, because the next thing a seller does is usually about one of them. */
export function RecentOrdersCard({ orders }) {
  const t = useCopy();

  return (
    <Panel
      title={t('bo.dash.recent')}
      hint={orders.length ? t('bo.dash.recentHint') : null}
    >
      {orders.length === 0 ? (
        <Empty
          Icon={ShoppingBag}
          title={t('bo.dash.recentEmpty')}
          hint={t('bo.dash.recentEmptyHint')}
        />
      ) : (
        <ul className="flex flex-col">
          {orders.map((order) => {
            const meta = orderStatus(order.status);

            return (
              <li
                key={order.id}
                className="flex items-center gap-2.5 border-b border-line py-2.5 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-head text-[12px] font-extrabold text-body" dir="ltr">
                    {order.number}
                  </p>
                  <p className="mt-0.5 truncate text-[10.5px] text-muted">
                    {nameOf(order.customer) || t('bo.dash.customer')} —{' '}
                    {t('bo.dash.pieces', { count: order.items })} — {timeAgo(order.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={cn(
                      'rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold',
                      CHIP[meta.tone] ?? CHIP.muted,
                    )}
                  >
                    {meta.label}
                  </span>
                  <span className="font-head text-[12px] font-extrabold text-body">
                    {formatMoney(order.total, { compact: true })}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
