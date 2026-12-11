import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, PackageSearch } from 'lucide-react';
import { useState } from 'react';

import { loadSellerOrders } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { formatMoney, nameOf, timeAgo } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { navigate } from '../../../lib/router';
import { orderStatus } from '../../../lib/orderStatus';
import { sellerMessage } from '../../../lib/sellerError';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Empty, Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';

const CHIP = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  link: 'border-link/30 bg-link-tint text-link-deep',
  tint: 'border-line bg-surface2 text-body',
  muted: 'border-line bg-surface2 text-muted',
  danger: 'border-danger/35 bg-danger-tint text-danger',
  crimson: 'border-danger/35 bg-danger-tint text-danger',
};

/** The filters a shop owner actually uses: what needs me, then the rest. */
const FILTERS = [
  { key: 'all' },
  { key: 'pending' },
  { key: 'confirmed' },
  { key: 'processing' },
  { key: 'shipped' },
  { key: 'delivered' },
  { key: 'cancelled' },
];

/**
 * How often the desk re-reads the list on its own.
 *
 * A shop is a place where an order arrives while nobody is looking: a seller
 * who has to press refresh to find out is a seller who confirms an order an
 * hour late. Twenty seconds is under the time it takes to pack a parcel and far
 * from the traffic a busy API would notice, and react-query stops the interval
 * while the tab is hidden.
 */
const LIVE_MS = 20_000;

export function OrdersScreen() {
  const t = useCopy();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('all');

  /* The list lives in the cache, not in this component: a status change made on
     the order screen invalidates this key and the row it belongs to is already
     correct when the seller comes back. */
  const {
    data,
    error,
    isPending,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['seller-orders', status],
    queryFn: ({ pageParam = 1 }) =>
      loadSellerOrders({ ...(status === 'all' ? {} : { status }), page: pageParam }),
    initialPageParam: 1,
    /* The server already says how many pages there are, so the panel never
         guesses at "is there more": it asks for the next one only while the
         last answer said there is one. */
    getNextPageParam: (last) => {
      const meta = last?.meta ?? {};
      const page = Number(meta.page);
      const pages = Number(meta.pages);

      return Number.isFinite(page) && Number.isFinite(pages) && page < pages ? page + 1 : undefined;
    },
    /* A new status is a new key, so the list starts at page one instead of
         staying on page four of a two-page answer. */
    refetchInterval: LIVE_MS,
  });

  /* Every page the seller has asked for, in the order the server gave them. */
  const pages = data?.pages ?? [];
  const orders = pages.flatMap((page) => page?.orders ?? []);
  /* The count says both numbers: a list that is all of them reads "13 من 13",
     and one that is not reads "50 من 80". */
  const total =
    pages[0]?.meta && Number.isFinite(pages[0].meta.total) ? pages[0].meta.total : orders.length;

  return (
    <SellerLayout
      current="orders"
      action={
        <Button type="button" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? t('bo.orders.updating') : t('bo.orders.refresh')}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setStatus(filter.key)}
              aria-pressed={status === filter.key}
              className={cn(
                'rounded-pill border px-3 py-1.5 font-head text-[12px] font-extrabold transition-colors',
                status === filter.key
                  ? 'border-transparent bg-gold text-ink shadow-gold'
                  : 'border-line bg-surface text-muted hover:text-body',
              )}
            >
              {filter.key === 'all' ? t('bo.filter.all') : orderStatus(filter.key).label}
            </button>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-muted">{t('bo.orders.liveHint')}</p>

        {error ? (
          <Panel title={t('bo.orders.loadFailed')}>
            <p className="text-[13px] leading-relaxed text-danger">{sellerMessage(error, t)}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {t('bo.orders.loadFailedHint')}
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-2"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['seller-orders'] })}
            >
              {t('bo.orders.refresh')}
            </Button>
          </Panel>
        ) : isPending && !data ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-[74px] w-full rounded-md" />
            ))}
          </div>
        ) : (
          <Panel
            title={t('bo.orders.title')}
            hint={orders.length ? t('bo.count.ordersOf', { shown: orders.length, total }) : null}
          >
            {orders.length === 0 ? (
              <Empty
                Icon={PackageSearch}
                title={t('bo.orders.empty')}
                hint={t('bo.orders.emptyHint')}
              />
            ) : (
              <ul className="flex flex-col">
                {orders.map((order) => {
                  const meta = orderStatus(order.status);

                  return (
                    <li key={order.id} className="border-b border-line last:border-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/seller/orders/${order.id}`)}
                        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 py-3 text-start transition-colors hover:bg-surface2"
                      >
                        {/* On a phone the status and the total drop to their own
                            line, so the customer, the pieces and the time stay
                            readable instead of being squeezed to four words. */}
                        <div className="min-w-0 flex-1 basis-[55%]">
                          <p className="font-head text-[12.5px] font-extrabold text-body" dir="ltr">
                            {order.order?.number ?? order.number}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted">
                            {nameOf(order.shippingAddress?.recipientName) || t('bo.dash.customer')}{' '}
                            — {t('bo.dash.pieces', { count: order.itemCount })} —{' '}
                            {timeAgo(order.createdAt)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold max-[560px]:order-3',
                            CHIP[meta.tone] ?? CHIP.muted,
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="shrink-0 font-head text-[12.5px] font-extrabold text-body max-[560px]:order-4">
                          {formatMoney(order.total, { compact: true })}
                        </span>
                        <ChevronLeft
                          className="h-4 w-4 shrink-0 text-muted max-[560px]:order-2"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* The rest of the shop's orders, one press away, in the same words
                the storefront and the products panel use. */}
            {hasNextPage ? (
              <div className="mt-3 flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                >
                  {isFetchingNextPage ? t('bo.more.loading') : t('bo.more')}
                </Button>
              </div>
            ) : null}
          </Panel>
        )}
      </div>
    </SellerLayout>
  );
}
