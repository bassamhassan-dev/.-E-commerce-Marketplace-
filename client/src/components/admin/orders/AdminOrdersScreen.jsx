import { PackageSearch, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { listAdminOrders, listAdminStores } from '../../../api/admin';
import { formatMoney, nameOf, timeAgo, toArabicDigits } from '../../../lib/format';
import { navigate } from '../../../lib/router';
import { orderStatus } from '../../../lib/orderStatus';
import { cn } from '../../../lib/utils';
import { Empty, Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { AdminLayout } from '../AdminLayout';

const CHIP = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  link: 'border-link/30 bg-link-tint text-link-deep',
  tint: 'border-line bg-surface2 text-body',
  muted: 'border-line bg-surface2 text-muted',
  danger: 'border-danger/35 bg-danger-tint text-danger',
};

/** The same ladder the seller sees, in the order an admin chases it. */
const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'pending', label: 'مستني تأكيد' },
  { key: 'confirmed', label: 'اتأكد' },
  { key: 'processing', label: 'بيتجهّز' },
  { key: 'shipped', label: 'في الطريق' },
  { key: 'delivered', label: 'اتسلّم' },
  { key: 'cancelled', label: 'اتلغى' },
  { key: 'delivery_failed', label: 'التسليم فشل' },
];

/**
 * الطلبات: every shop's orders in one desk.
 *
 * The row is a seller order, not a basket, because that is what actually moves:
 * one checkout can be three parcels in three states, and an admin chasing a
 * stuck order is chasing one of them.
 */
export function AdminOrdersScreen() {
  const [status, setStatus] = useState('all');
  const [storeId, setStoreId] = useState('');
  const [stores, setStores] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let alive = true;
    listAdminStores()
      .then((rows) => {
        if (alive) setStores(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        /* The filter still works without the list; a shop can be reached by its
           orders. An empty select is better than a screen that will not open. */
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    listAdminOrders({ status: status === 'all' ? '' : status, store: storeId, limit: 50 })
      .then((answer) => {
        if (alive) setData(answer);
      })
      .catch((failure) => {
        if (alive) setError(failure);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [status, storeId, attempt]);

  const rows = useMemo(() => data?.orders ?? [], [data]);
  const total = data?.meta?.total ?? rows.length;

  return (
    <AdminLayout
      current="orders"
      title="الطلبات"
      subtitle="طلبات كل المتاجر في مكان واحد: حالاتها، ومين بيستنى إيه، ومين ورا الطلب."
      action={
        <Button type="button" size="sm" variant="outline" onClick={reload}>
          <RefreshCw className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
          تحديث
        </Button>
      }
    >
      <div className="grid gap-4">
        <Panel title="الفلترة" hint="الحالة، والمتجر، والاتنين مع بعض.">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setStatus(filter.key)}
                aria-pressed={status === filter.key}
                className={cn(
                  'rounded-pill border px-3 py-1.5 font-head text-[12px] font-extrabold transition-colors',
                  status === filter.key
                    ? 'border-gold bg-gold text-ink'
                    : 'border-line bg-surface2 text-muted hover:text-body',
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <div className="mt-3 max-w-[320px]">
            <label className="mb-1.5 block font-head text-[12px] font-extrabold text-muted" htmlFor="storeFilter">
              المتجر
            </label>
            <select
              id="storeFilter"
              value={storeId}
              onChange={(event) => setStoreId(event.target.value)}
              className="h-[40px] w-full rounded-sm border border-line bg-surface2 px-3 text-[13.5px] text-body outline-none focus:border-gold"
            >
              <option value="">كل المتاجر</option>
              {stores.map((store) => (
                <option key={store.id} value={store.id}>
                  {nameOf(store.name)}
                </option>
              ))}
            </select>
          </div>
        </Panel>

        <Panel
          title="طلبات المتاجر"
          hint={loading ? 'بنقرا…' : `${toArabicDigits(total)} طلب`}
        >
          {error ? (
            <Empty
              Icon={PackageSearch}
              title="الطلبات مش راضية تيجي"
              hint={error.message || 'جرّب تحديث تاني.'}
            />
          ) : loading ? (
            <div className="grid gap-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : rows.length === 0 ? (
            <Empty
              Icon={PackageSearch}
              title="مفيش طلبات هنا"
              hint="لو الفلتر ضيّق، جرّب الكل أو غيّر المتجر."
            />
          ) : (
            <div className="grid gap-2">
              {rows.map((row) => {
                const info = orderStatus(row.status);
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => navigate(`/admin/orders/${row.id}`)}
                    className="grid w-full gap-2 rounded-sm border border-line bg-surface2 px-3 py-2.5 text-start transition-colors hover:border-line-strong sm:grid-cols-[auto_1fr_auto_auto_auto] sm:items-center sm:gap-3"
                  >
                    <span className="font-latin text-[12.5px] font-semibold text-body">
                      {row.number}
                    </span>
                    <span className="min-w-0 truncate text-[13px] text-body">
                      {nameOf(row.store?.name) || '—'}
                      <span className="text-muted"> · {row.order?.customer?.name || row.order?.number || '—'}</span>
                    </span>
                    <span
                      className={cn(
                        'justify-self-start rounded-pill border px-2 py-0.5 font-head text-[11px] font-extrabold',
                        CHIP[info.tone] ?? CHIP.tint,
                      )}
                    >
                      {info.label}
                    </span>
                    <span className="font-latin text-[12.5px] font-semibold text-body">
                      {formatMoney(row.total)}
                    </span>
                    <span className="text-[11.5px] text-muted">{timeAgo(row.createdAt)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>
      </div>
    </AdminLayout>
  );
}
