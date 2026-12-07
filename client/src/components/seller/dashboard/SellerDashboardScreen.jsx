import { Banknote, HandCoins, ShoppingBag, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { loadSellerDashboard } from '../../../api/dashboard';
import { formatCount, formatMoney, toArabicDigits } from '../../../lib/format';
import { AttentionStrip } from '../../backoffice/AttentionStrip';
import { RangeSwitch, UpdatedAt } from '../../backoffice/DashboardControls';
import { KpiCard } from '../../backoffice/KpiCard';
import { Panel } from '../../backoffice/Panel';
import { TrendChart } from '../../backoffice/TrendChart';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { SellerLayout } from '../SellerLayout';
import { OrdersByStatus } from './OrdersByStatus';
import { RecentOrdersCard } from './RecentOrdersCard';
import { SellerMoneyCard } from './SellerMoneyCard';
import { sellerAttention } from './sellerAttention';
import { StockCard } from './StockCard';
import { TopProductsCard } from './TopProductsCard';

function Loading() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-[62px] w-full rounded-md" />
      <div className="grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2 max-[560px]:grid-cols-1">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} className="h-[104px] w-full rounded-md" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-3">
        <Skeleton className="col-span-8 h-[300px] rounded-md max-[1180px]:col-span-12" />
        <Skeleton className="col-span-4 h-[300px] rounded-md max-[1180px]:col-span-12" />
      </div>
    </div>
  );
}

/**
 * The shop's home screen.
 *
 * It answers the two questions a seller opens the panel with: what happened in
 * my shop, and what is waiting on me right now. Everything is one request, so
 * the strip at the top and the money at the bottom are read at the same moment
 * and cannot disagree with each other while the page is open.
 */
export function SellerDashboardScreen() {
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    loadSellerDashboard(days)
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
  }, [days, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  const controls = (
    <>
      <RangeSwitch value={days} onChange={setDays} disabled={loading} />
      <UpdatedAt at={data?.generatedAt} loading={loading} onRefresh={reload} />
    </>
  );

  if (error) {
    return (
      <SellerLayout current="dashboard" action={controls}>
        <Panel title="الأرقام مش راضية تيجي">
          <p className="text-[13px] leading-relaxed text-muted">
            الشاشة دي بتقرا من متجرك، ولو المتجر لسه مستني موافقة الإدارة مش هيكون فيه
            حاجة تتقرا. جرّب تاني، ولو المشكلة فضلت كلّم الإدارة.
          </p>
          <Button type="button" className="mt-4" onClick={reload}>
            جرّب تاني
          </Button>
        </Panel>
      </SellerLayout>
    );
  }

  if (!data) {
    return (
      <SellerLayout current="dashboard" action={controls}>
        <Loading />
      </SellerLayout>
    );
  }

  const yesterday = data.trend[data.trend.length - 2] ?? { orders: 0 };
  const orderDelta =
    yesterday.orders > 0
      ? Math.round(((data.today.orders - yesterday.orders) / yesterday.orders) * 100)
      : null;

  return (
    <SellerLayout current="dashboard" action={controls}>
      <div className="flex flex-col gap-3">
        <AttentionStrip items={sellerAttention(data)} />

        <div className="grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2 max-[560px]:grid-cols-1">
          <KpiCard
            label="طلبات النهارده"
            value={formatCount(data.today.orders)}
            unit="طلب"
            hint={`امبارح ${formatCount(yesterday.orders)} طلب`}
            delta={orderDelta === null ? null : { value: orderDelta }}
            Icon={ShoppingBag}
            tone="gold"
          />
          <KpiCard
            label={`مبيعات آخر ${toArabicDigits(days)} يوم`}
            value={formatMoney(data.totals.value, { compact: true })}
            hint={`من ${formatCount(data.totals.pricedOrders)} طلب`}
            Icon={TrendingUp}
            tone="link"
          />
          <KpiCard
            label="كاش اتحصّل"
            value={formatMoney(data.totals.collected, { compact: true })}
            hint={`${formatCount(data.totals.collectedOrders)} طلب اتحصّل`}
            Icon={Banknote}
            tone="ink"
          />
          <KpiCard
            label="عمولة مستحقة للمنصة"
            value={formatMoney(data.totals.commissionOwed, { compact: true })}
            hint="مديونية عليك، من الدفتر"
            Icon={HandCoins}
            tone="gold"
          />
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8 min-w-0 max-[1180px]:col-span-12">
            <TrendChart series={data.trend} rangeDays={days} />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <OrdersByStatus overview={data.overview} />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-6 max-[900px]:col-span-12">
            <TopProductsCard rows={data.topProducts} rangeDays={days} />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-6 max-[900px]:col-span-12">
            <SellerMoneyCard
              money={data.overview.money}
              commissionOwed={data.totals.commissionOwed}
            />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <RecentOrdersCard orders={data.recentOrders} />
          </div>
        </div>

        <StockCard catalog={data.catalog} products={data.overview.products} />
      </div>
    </SellerLayout>
  );
}
