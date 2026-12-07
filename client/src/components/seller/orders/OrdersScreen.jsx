import { ChevronLeft, PackageSearch } from 'lucide-react';
import { useEffect, useState } from 'react';

import { loadSellerOrders } from '../../../api/seller';
import { arabicCount, formatMoney, nameOf, timeAgo, toArabicDigits } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { navigate } from '../../../lib/router';
import { orderStatus } from '../../../lib/orderStatus';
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
  { key: 'all', label: 'الكل' },
  { key: 'pending', label: 'مستني تأكيد' },
  { key: 'confirmed', label: 'اتأكد' },
  { key: 'processing', label: 'بيتجهّز' },
  { key: 'shipped', label: 'في الطريق' },
  { key: 'delivered', label: 'اتسلّم' },
  { key: 'cancelled', label: 'اتلغى' },
];

export function OrdersScreen() {
  const [status, setStatus] = useState('all');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    loadSellerOrders(status === 'all' ? {} : { status })
      .then((next) => {
        if (!alive) return;
        setData(next);
        setLoading(false);
      })
      .catch((problem) => {
        if (!alive) return;
        setError(problem);
        setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [status, attempt]);

  const orders = data?.orders ?? [];

  return (
    <SellerLayout
      current="orders"
      action={
        <Button
          type="button"
          variant="outline"
          onClick={() => setAttempt((value) => value + 1)}
          disabled={loading}
        >
          تحديث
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
              {filter.label}
            </button>
          ))}
        </div>

        {error ? (
          <Panel title="الطلبات مش راضية تيجي">
            <p className="text-[13px] leading-relaxed text-muted">
              جرّب تحديث الصفحة. لو المشكلة فضلت، الإدارة تقدر تشوفها من عندها.
            </p>
          </Panel>
        ) : loading && !data ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-[74px] w-full rounded-md" />
            ))}
          </div>
        ) : (
          <Panel
            title="طلبات متجرك"
            hint={
              orders.length
                ? `${arabicCount(orders.length, { one: 'طلب واحد', two: 'طلبين', few: 'طلبات', many: 'طلب' })}${
                    status === 'all' ? '' : ' في الحالة دي'
                  }`
                : null
            }
          >
            {orders.length === 0 ? (
              <Empty
                Icon={PackageSearch}
                title="مفيش طلبات هنا"
                hint="لو الفلتر ضيّق، جرّب الكل. أول طلب يتم في متجرك هيظهر هنا."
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
                        className="flex w-full items-center gap-3 py-3 text-start transition-colors hover:bg-surface2"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-head text-[12.5px] font-extrabold text-body" dir="ltr">
                            {order.order?.number ?? order.number}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {nameOf(order.shippingAddress?.recipientName) || 'عميل'} —{' '}
                            {toArabicDigits(order.itemCount)} قطعة — {timeAgo(order.createdAt)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-pill border px-2 py-0.5 font-head text-[10.5px] font-extrabold',
                            CHIP[meta.tone] ?? CHIP.muted,
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="shrink-0 font-head text-[12.5px] font-extrabold text-body">
                          {formatMoney(order.total, { compact: true })}
                        </span>
                        <ChevronLeft
                          className="h-4 w-4 shrink-0 text-muted"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </SellerLayout>
  );
}
