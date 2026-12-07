import { ArrowRight, PackageSearch } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { loadAdminOrder } from '../../../api/admin';
import { loadGovernorates } from '../../../api/orders';
import { formatMoney, nameOf, timeAgo, toDigits } from '../../../lib/format';
import { navigate } from '../../../lib/router';
import { orderStatus } from '../../../lib/orderStatus';
import { StatusTrail } from '../../orders/StatusTrail';
import { Empty, Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { AdminLayout } from '../AdminLayout';

/**
 * طلب واحد: the parcel as the admin needs it.
 *
 * The trail is the seller's own component, fed by the same transitions the API
 * already returns, so the two panels cannot drift into telling different
 * stories about the same order.
 */
export function AdminOrderScreen({ orderId }) {
  const [order, setOrder] = useState(null);
  const [governorates, setGovernorates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    // The order carries the governorate as its slug; the list is what turns it
    // back into the name the customer picked.
    Promise.all([loadAdminOrder(orderId), loadGovernorates().catch(() => [])])
      .then(([next, list]) => {
        setOrder(next);
        setGovernorates(list ?? []);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  const info = order ? orderStatus(order.status) : null;
  const address = order?.parentOrder?.address ?? null;
  const governorateName = address
    ? nameOf(governorates.find((row) => row.code === address.governorate)?.name) ||
      address.governorate
    : '';

  return (
    <AdminLayout
      current="orders"
      title={order ? `طلب ${order.number}` : 'طلب'}
      subtitle={order ? `${nameOf(order.store?.name) || 'متجر'} · ${info?.label ?? ''}` : 'بنقرا الطلب…'}
      action={
        <Button type="button" size="sm" variant="outline" onClick={() => navigate('/admin/orders')}>
          <ArrowRight className="me-1.5 h-4 w-4" strokeWidth={2} aria-hidden="true" />
          كل الطلبات
        </Button>
      }
    >
      {error ? (
        <Panel>
          <Empty
            Icon={PackageSearch}
            title="الطلب مش راضي ييجي"
            hint={error.message || 'جرّب تفتحه تاني من القائمة.'}
          />
        </Panel>
      ) : loading || !order ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="grid gap-4">
          <Panel title="الطلب" hint={`اتعمل ${timeAgo(order.createdAt)}`}>
            <dl className="grid gap-3 sm:grid-cols-4">
              <div>
                <dt className="text-[11.5px] text-muted">المتجر</dt>
                <dd className="text-[13.5px] text-body">{nameOf(order.store?.name) || '—'}</dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-muted">العميل</dt>
                <dd className="text-[13.5px] text-body">
                  {order.parentOrder?.customer?.name || '—'}
                  {order.parentOrder?.customer?.email ? (
                    <span className="block text-[11.5px] text-muted">
                      {order.parentOrder.customer.email}
                    </span>
                  ) : null}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-muted">الطلب الأصلي</dt>
                <dd className="font-latin text-[13.5px] text-body">
                  {order.parentOrder?.number || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-muted">الإجمالي</dt>
                <dd className="font-latin text-[13.5px] font-semibold text-body">
                  {formatMoney(order.total)}
                </dd>
              </div>
            </dl>
          </Panel>

          <StatusTrail order={order} />

          <Panel title="المنتجات" hint={`${toDigits(order.items?.length ?? 0)} سطر`}>
            <div className="grid gap-2">
              {(order.items ?? []).map((line) => (
                <div
                  key={line.id ?? line.variantId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line bg-surface2 px-3 py-2"
                >
                  <span className="text-[13px] text-body">
                    {nameOf(line.name) || line.title || '—'}
                    {line.variantLabel ? (
                      <span className="text-muted"> · {line.variantLabel}</span>
                    ) : null}
                  </span>
                  <span className="font-latin text-[12.5px] text-muted">
                    {toDigits(line.quantity)} × {formatMoney(line.unitPrice ?? line.price)}
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          {address ? (
            <Panel title="عنوان التسليم">
              <p className="text-[13px] leading-relaxed text-body">
                {address.recipientName} · {address.phone}
                <br />
                {[address.street, address.building && `عمارة ${address.building}`, address.city, governorateName]
                  .filter(Boolean)
                  .join('، ')}
              </p>
            </Panel>
          ) : null}
        </div>
      )}
    </AdminLayout>
  );
}
