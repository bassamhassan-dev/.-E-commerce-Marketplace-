import { useEffect, useState } from 'react';
import { ArrowRight, Package } from 'lucide-react';

import { cancelOrder, loadGovernorates, loadOrder } from '../../api/orders';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { moneyFromMinor, toArabicDigits } from '../../lib/format';
import {
  dateText,
  deliveryText,
  isCancellable,
  paymentLabel,
  statusLabel,
} from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { Button } from '../ui/button';
import { StatusBadge } from './OrdersPage';

const CANCELLED_BY = { customer: 'العميل', seller: 'البائع', admin: 'الإدارة' };

const ACTOR = { customer: 'العميل', seller: 'البائع', admin: 'الإدارة' };

/**
 * One order, in full: what was bought, from which store, what it costs, where
 * it is going, and everything that has happened to it so far. A buyer can stop
 * it here while no store has started preparing it.
 */
export function OrderPage({ orderId }) {
  const { status: authStatus, isSignedIn } = useAuth();
  const { show } = useToast();
  const [state, setState] = useState({ order: null, loading: true, error: null });
  const [governorates, setGovernorates] = useState([]);
  const [cancelling, setCancelling] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState(null);

  useEffect(() => {
    if (authStatus === 'anonymous') {
      navigate('/signin?next=' + encodeURIComponent('/orders/' + orderId), { replace: true });
    }
  }, [authStatus, orderId]);

  useEffect(() => {
    if (!isSignedIn) return undefined;

    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadGovernorates()
      .then((rows) => {
        if (alive) setGovernorates(rows);
      })
      .catch(() => {
        /* the address still shows its city; only the governorate label waits */
      });

    loadOrder(orderId)
      .then((order) => {
        if (alive) setState({ order, loading: false, error: null });
      })
      .catch((error) => {
        if (alive) setState({ order: null, loading: false, error });
      });

    return () => {
      alive = false;
    };
  }, [isSignedIn, orderId]);

  const order = state.order;

  // A fully cancelled order keeps what was ordered on its seller orders; the
  // parent's own totals follow the parts still running and read zero (OPEN-08).
  const cancelled = order?.status === 'cancelled';
  const orderedTotals = (order?.sellers ?? []).reduce(
    (sum, part) => ({
      subtotal: sum.subtotal + (part.subtotal?.amount ?? 0),
      shipping: sum.shipping + (part.shippingFee?.amount ?? 0),
      tax: sum.tax + (part.taxMinor?.amount ?? 0),
      total: sum.total + (part.total?.amount ?? 0),
    }),
    { subtotal: 0, shipping: 0, tax: 0, total: 0 },
  );

  const governorateLabel = (slug) => {
    const found = governorates.find((row) => row.code === slug);
    return found ? found.name.ar || found.name.en : slug || '';
  };

  const submitCancel = async () => {
    setFailure(null);
    setCancelling(true);
    try {
      const next = await cancelOrder(orderId, reason.trim() || undefined);
      setState({ order: next, loading: false, error: null });
      setConfirming(false);
      setReason('');
      show('الطلب اتلغى، والمخزون رجع للمتجر.');
    } catch (error) {
      setFailure(
        error.code === 'ORDER_NOT_CANCELLABLE'
          ? 'الطلب بدأ يتجهّز، فمش ممكن يتلغى من هنا. تقدر ترفض الاستلام لما يوصل.'
          : error.message || 'مش قادرين نلغي الطلب دلوقتي.',
      );
    } finally {
      setCancelling(false);
    }
  };

  if (state.loading) {
    return (
      <main className="mx-auto w-full max-w-[880px] px-5 py-16 max-[560px]:px-3.5">
        <p className="text-[14px] text-muted">بنجيب الطلب…</p>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="mx-auto w-full max-w-[720px] px-5 py-16 text-center max-[560px]:px-3.5">
        <h1 className="text-[22px] font-extrabold">الطلب مش موجود</h1>
        <p className="mt-2 text-[14px] text-muted">
          {state.error && state.error.status === 404
            ? 'الطلب ده مش من طلباتك، أو اتمسح.'
            : 'مش قادرين نجيبه دلوقتي. جرّب تاني بعد شوية.'}
        </p>
        <Button className="mt-6" onClick={() => navigate('/orders')}>
          كل طلباتي
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[880px] px-5 py-10 max-[560px]:px-3.5">
      <button
        type="button"
        onClick={() => navigate('/orders')}
        className="inline-flex items-center gap-1.5 text-[13px] font-bold text-link-text hover:underline"
      >
        <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        كل طلباتي
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-head text-[24px] font-extrabold">{order.number}</h1>
          <p className="mt-1 text-[13px] text-muted">
            {dateText(order.createdAt)} · {toArabicDigits(order.itemsCount)} قطعة ·{' '}
            {paymentLabel(order.paymentStatus)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      {isCancellable(order.status) ? (
        <section className="mt-5 rounded-lg border border-line bg-surface p-4 shadow-2">
          {confirming ? (
            <div className="flex flex-col gap-3">
              <p className="text-[13.5px] font-bold">
                متأكد إنك عايز تلغي الطلب؟ اللي لسه ما اتشحنش هيرجع للمخزن.
              </p>
              <label htmlFor="cancelReason" className="text-[12.5px] text-muted">
                السبب (اختياري، بس بيساعد المتجر)
              </label>
              <input
                id="cancelReason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="h-[44px] w-full rounded-sm border border-line bg-surface2 px-3.5 text-[14px] outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
                placeholder="مثال: طلبت المقاس الغلط"
              />
              {failure ? (
                <p className="rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger">
                  {failure}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
                  رجوع
                </Button>
                <Button
                  size="sm"
                  variant="dark"
                  disabled={cancelling}
                  onClick={submitCancel}
                  aria-busy={cancelling || undefined}
                >
                  {cancelling ? 'بنلغي…' : 'أكد الإلغاء'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-muted">
                الطلب دلوقتي «{statusLabel(order.status)}»، وتقدر تلغيه من هنا. أول ما المتجر يبدأ
                يجهّزه، مش هينفع تلغيه، وساعتها ترفض الاستلام.
              </p>
              <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
                إلغاء الطلب
              </Button>
            </div>
          )}
        </section>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-4">
          {order.sellers.map((part) => (
            <section
              key={part.id}
              className="rounded-lg border border-line bg-surface p-4 shadow-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-head text-[14px] font-extrabold">
                  {part.store ? part.store.name : 'متجر'}
                </p>
                <StatusBadge status={part.status} />
              </div>

              {part.cancelledBy ? (
                <p className="mt-2 rounded-sm bg-danger-tint px-3 py-2 text-[12px] font-bold text-danger">
                  اتلغى بواسطة {CANCELLED_BY[part.cancelledBy] ?? part.cancelledBy}
                  {part.cancelReason ? ' — ' + part.cancelReason : ''}
                </p>
              ) : null}

              <ul className="mt-3 flex flex-col gap-3">
                {part.items.map((item) => (
                  <li key={item.id} className="flex items-start gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        width={56}
                        height={56}
                        loading="lazy"
                        className="h-14 w-14 shrink-0 rounded-sm bg-surface2 object-cover"
                      />
                    ) : (
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-sm bg-surface2">
                        <Package className="h-5 w-5 text-muted" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="clamp-2 text-[13px] font-bold">
                        {item.name ? item.name.ar || item.name.en : 'منتج'}
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted">
                        {toArabicDigits(item.quantity)} × {moneyFromMinor(item.unitPrice)}
                        {item.discount && item.discount.amount
                          ? ' · خصم ' + moneyFromMinor(item.discount)
                          : ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-head text-[13px] font-extrabold">
                      {moneyFromMinor(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 flex flex-col gap-1 border-t border-line pt-3 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <dt className="text-muted">المنتجات</dt>
                  <dd>{moneyFromMinor(part.subtotal)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">الشحن</dt>
                  <dd>{moneyFromMinor(part.shippingFee)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted">المدة</dt>
                  <dd>{deliveryText(part.deliveryDuration)}</dd>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-1.5">
                  <dt className="font-bold">إجمالي المتجر</dt>
                  <dd className="font-head font-extrabold">{moneyFromMinor(part.total)}</dd>
                </div>
              </dl>

              {part.shipment && part.shipment.shippingCompany ? (
                <p className="mt-2 text-[12px] text-muted">
                  الشحن مع {part.shipment.shippingCompany}
                  {part.shipment.trackingNumber ? ' · ' + part.shipment.trackingNumber : ''}
                </p>
              ) : null}
            </section>
          ))}

          {order.timeline && order.timeline.length ? (
            <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
              <h2 className="font-head text-[14px] font-extrabold">اللي حصل للطلب</h2>
              <ol className="mt-3 flex flex-col gap-2.5">
                {order.timeline.map((row, index) => (
                  <li key={row.at + '-' + index} className="flex gap-3 text-[12.5px]">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold">
                        {row.to === 'pending' ? 'الطلب اتسجل' : statusLabel(row.to)}
                        <span className="font-normal text-muted">
                          {' '}
                          — {ACTOR[row.actorRole] ?? row.actorRole}
                        </span>
                      </p>
                      <p className="text-muted">{dateText(row.at)}</p>
                      {row.reason && row.to !== 'pending' ? (
                        <p className="text-muted">{row.reason}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="flex h-fit flex-col gap-4 lg:sticky lg:top-[120px]">
          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[14px] font-extrabold">الإجمالي</h2>
            <dl className="mt-2 flex flex-col gap-1.5 text-[12.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-muted">المنتجات</dt>
                <dd>{moneyFromMinor(cancelled ? orderedTotals.subtotal : order.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">الشحن</dt>
                <dd>{moneyFromMinor(cancelled ? orderedTotals.shipping : order.shippingTotal)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted">الضرائب</dt>
                <dd>{moneyFromMinor(cancelled ? orderedTotals.tax : order.taxMinor)}</dd>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-line pt-2">
                <dt className="font-head text-[14px] font-extrabold">الإجمالي</dt>
                <dd className="font-head text-[17px] font-extrabold">
                  {moneyFromMinor(cancelled ? orderedTotals.total : order.grandTotal)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-[11.5px] text-muted">
              الدفع كاش عند الاستلام، ومفيش ضرائب في المرحلة دي.
            </p>
          </section>

          <section className="rounded-lg border border-line bg-surface p-4 shadow-2">
            <h2 className="font-head text-[14px] font-extrabold">التوصيل</h2>
            <p className="mt-2 text-[13px] font-bold">{order.address.recipientName}</p>
            <p className="text-[12.5px] text-muted">{order.address.phone}</p>
            <p className="mt-1 text-[12.5px] leading-[1.7] text-muted">
              {order.address.street}
              {order.address.building ? '، عمارة ' + order.address.building : ''}
              {order.address.floor ? '، دور ' + order.address.floor : ''}
              {order.address.apartment ? '، شقة ' + order.address.apartment : ''}
              <br />
              {order.address.city}، {governorateLabel(order.address.governorate)}
            </p>
            {order.contactPhone ? (
              <p className="mt-2 text-[12.5px] text-muted">
                المندوب بيكلم: <span className="font-bold text-body">{order.contactPhone}</span>
              </p>
            ) : null}
            {order.note ? (
              <p className="mt-2 rounded-sm bg-surface2 px-3 py-2 text-[12px] text-muted">
                {order.note}
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </main>
  );
}
