import { useCallback, useEffect, useState } from 'react';
import { Banknote, HandCoins, ShoppingBag, TrendingUp } from 'lucide-react';

import { loadAdminDashboard } from '../../../api/dashboard';
import { adminMessage } from '../../../lib/adminError';
import { useCopy } from '../../../lib/copy';
import { formatCount, formatMoney } from '../../../lib/format';
import { AdminLayout } from '../AdminLayout';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { ActivityCard } from './ActivityCard';
import { AttentionStrip } from '../../backoffice/AttentionStrip';
import { attentionItems } from './attentionItems';
import { CatalogHealth } from './CatalogHealth';
import { RangeSwitch, UpdatedAt } from '../../backoffice/DashboardControls';
import { KpiCard } from '../../backoffice/KpiCard';
import { MoneyCard } from './MoneyCard';
import { Panel } from '../../backoffice/Panel';
import { PipelineCard } from './PipelineCard';
import { TopSellersCard } from './TopSellersCard';
import { TrendChart } from '../../backoffice/TrendChart';

function Loading() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[104px] w-full" rounded="rounded-md" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-3">
        <Skeleton className="col-span-8 h-[320px] max-[1180px]:col-span-12" rounded="rounded-md" />
        <Skeleton className="col-span-4 h-[320px] max-[1180px]:col-span-12" rounded="rounded-md" />
      </div>
      <div className="grid grid-cols-12 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton
            key={index}
            className="col-span-4 h-[230px] max-[1180px]:col-span-12"
            rounded="rounded-md"
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The admin's home.
 *
 * The order of the page is the order of the questions: what needs me (the
 * strip), how are we doing (the numbers and the shape of the weeks), where is
 * the work (the pipeline), then the three quiet lists that explain the numbers
 * (shops, money, decisions) and finally the catalogue's health.
 */
export function DashboardScreen() {
  const t = useCopy();
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    loadAdminDashboard(days)
      .then((next) => {
        if (!alive) return;
        setData(next);
        setLoading(false);
      })
      .catch((problem) => {
        if (!alive) return;
        setError(adminMessage(problem));
        setLoading(false);
      });

    /* The page keeps itself current: a dashboard someone leaves open while
       they work is the one most likely to be out of date, and a card that says
       "one order today" should not still say it an hour later. */
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setAttempt((value) => value + 1);
    }, 60000);

    return () => {
      alive = false;
      window.clearInterval(timer);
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
      <AdminLayout current="dashboard" action={controls}>
        <Panel title={t('bo.ad.dash.errorTitle')}>
          <p className="text-[13px] leading-relaxed text-body">{error}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={reload}>
            {t('bo.ad.retry')}
          </Button>
        </Panel>
      </AdminLayout>
    );
  }

  if (!data) {
    return (
      <AdminLayout current="dashboard" action={controls}>
        <Loading />
      </AdminLayout>
    );
  }

  const yesterday = data.trend[data.trend.length - 2] ?? { orders: 0 };
  const orderDelta =
    yesterday.orders > 0
      ? Math.round(((data.today.orders - yesterday.orders) / yesterday.orders) * 100)
      : null;

  return (
    <AdminLayout current="dashboard" action={controls}>
      <div className="flex flex-col gap-3">
        <AttentionStrip items={attentionItems(data, t)} />

        <div className="grid grid-cols-4 gap-3 max-[1180px]:grid-cols-2 max-[560px]:grid-cols-1">
          <KpiCard
            label={t('bo.ad.kpi.todayOrders')}
            value={formatCount(data.today.orders)}
            unit={t(data.today.orders === 1 ? 'bo.ad.kpi.orderOne' : 'bo.ad.kpi.orderUnit')}
            hint={t('bo.ad.kpi.yesterday', { count: formatCount(yesterday.orders) })}
            delta={orderDelta === null ? null : { value: orderDelta }}
            Icon={ShoppingBag}
            tone="gold"
            href="/admin/orders"
          />
          <KpiCard
            label={t('bo.ad.kpi.salesRange', { days: formatCount(days) })}
            value={formatMoney(data.totals.value, { compact: true })}
            hint={t('bo.ad.kpi.fromOrders', { count: formatCount(data.totals.pricedOrders) })}
            Icon={TrendingUp}
            tone="link"
            href="/admin/orders"
          />
          <KpiCard
            label={t('bo.ad.kpi.collected')}
            value={formatMoney(data.totals.collected, { compact: true })}
            hint={t('bo.ad.kpi.collectedOrders', {
              count: formatCount(data.totals.collectedOrders),
            })}
            Icon={Banknote}
            tone="ink"
            href="/admin/orders"
          />
          <KpiCard
            label={t('bo.ad.kpi.receivable')}
            value={formatMoney(data.totals.receivable, { compact: true })}
            hint={t('bo.ad.kpi.receivableHint')}
            Icon={HandCoins}
            tone="gold"
            href="/admin/orders"
          />
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8 min-w-0 max-[1180px]:col-span-12">
            <TrendChart series={data.trend} rangeDays={days} />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <PipelineCard
              pipeline={data.pipeline}
              live={data.orders.live}
              stalePending={data.orders.stalePending}
            />
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <TopSellersCard rows={data.topSellers} rangeDays={days} />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <MoneyCard totals={data.totals} />
          </div>
          <div className="col-span-4 min-w-0 max-[1180px]:col-span-12">
            <ActivityCard rows={data.activity} />
          </div>
        </div>

        <CatalogHealth catalog={data.catalog} stores={data.stores} />
      </div>
    </AdminLayout>
  );
}
