import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, MapPin, Phone, Truck } from 'lucide-react';

import { loadOrder } from '../../api/account';
import { toArabicDigits } from '../../lib/format';
import { formatDateTime, orderMoney, statusInfo } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { ReviewBlock } from './ReviewBlock';
import { StatusTrail } from './StatusTrail';

const TRACKING_LABEL = {
  picked_up: 'شركة الشحن استلمت الشحنة',
  in_transit: 'في الطريق',
  out_for_delivery: 'مع المندوب',
  delivered: 'وصلت',
  delivery_failed: 'محاولة تسليم فشلت',
  returned_to_sender: 'رجعت للمتجر',
};

function StatusBadge({ status }) {
  const info = statusInfo(status);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-3 py-1 font-head text-[12px] font-extrabold',
        info.tone === 'gold' && 'bg-gold text-ink',
        info.tone === 'link' && 'bg-link-tint text-link-deep',
        info.tone === 'done' && 'bg-link text-white',
        info.tone === 'danger' && 'bg-danger-tint text-danger',
        info.tone === 'muted' && 'bg-surface2 text-muted',
      )}
    >
      {info.label}
    </span>
  );
}

function SellerCard({ seller }) {
  const store = seller.store?.name ?? 'متجر';
  const shipment = seller.shipment;
  const tracking = shipment?.trackingStatus;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface shadow-1">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface2 px-4 py-3">
        <div>
          <p className="font-head text-[14.5px] font-extrabold">{store}</p>
          <p className="text-[11.5px] text-muted">طلب {seller.number}</p>
        </div>
        <StatusBadge status={seller.status} />
      </header>

      <ul className="divide-y divide-line">
        {seller.items.map((item, index) => (
          <li key={`${item.sku}-${index}`} className="flex items-center gap-3 px-4 py-3">
            <img
              src={item.image || '/img/p-headphones.jpg'}
              alt=""
              width={56}
              height={56}
              loading="lazy"
              className="h-14 w-14 shrink-0 rounded-sm bg-surface2 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="clamp-2 text-[13.5px] font-bold leading-[1.5]">
                {item.name?.ar ?? item.name?.en ?? 'منتج'}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {Object.values(item.attributes ?? {}).join(' • ') || item.sku}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {toArabicDigits(item.quantity)} × {orderMoney(item.unitPrice)}
              </p>
            </div>
            <span className="shrink-0 font-head text-[13.5px] font-extrabold">
              {orderMoney(item.lineTotal)}
            </span>
          </li>
        ))}
      </ul>

      <footer className="grid gap-1.5 border-t border-line px-4 py-3 text-[12.5px]">
        <div className="flex items-center justify-between text-muted">
          <span>الشحن</span>
          <span>{orderMoney(seller.shippingFee)}</span>
        </div>
        <div className="flex items-center justify-between font-bold">
          <span>إجمالي المتجر</span>
          <span className="font-head text-[14px]">{orderMoney(seller.total)}</span>
        </div>

        {shipment?.shippingCompany || tracking ? (
          <div className="mt-2 rounded-sm bg-surface2 px-3 py-2">
            <p className="flex items-center gap-1.5 font-head text-[12.5px] font-extrabold">
              <Truck className="h-4 w-4 text-gold-deep" strokeWidth={2} aria-hidden="true" />
              {shipment?.shippingCompany ?? 'شركة الشحن'}
              {tracking ? <span className="font-bold text-muted">— {TRACKING_LABEL[tracking] ?? tracking}</span> : null}
            </p>
            {shipment?.trackingNumber ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted">
                رقم التتبع {shipment.trackingNumber}
                {shipment.trackingUrl ? (
                  <a
                    href={shipment.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-link-text hover:underline"
                  >
                    تتبّع الشحنة
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </a>
                ) : null}
              </p>
            ) : null}
          </div>
        ) : null}
      </footer>
    </section>
  );
}

function AddressCard({ order }) {
  const address = order.address ?? {};

  return (
    <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
      <h2 className="mb-2 flex items-center gap-1.5 font-head text-[14.5px] font-extrabold">
        <MapPin className="h-4 w-4 text-gold-deep" strokeWidth={2} aria-hidden="true" />
        عنوان التوصيل
      </h2>
      <p className="text-[13.5px] font-bold">{address.recipientName}</p>
      <p className="mt-1 text-[13px] leading-[1.8] text-muted">
        {[address.street, address.building && `عمارة ${address.building}`, address.floor && `دور ${address.floor}`, address.apartment && `شقة ${address.apartment}`, address.city]
          .filter(Boolean)
          .join('، ')}
      </p>
      {order.contactPhone ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted">
          <Phone className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {order.contactPhone}
        </p>
      ) : null}
      {address.notes ? <p className="mt-1.5 text-[12.5px] text-muted">ملاحظة: {address.notes}</p> : null}
    </section>
  );
}

/**
 * One order, in full: where it is, what is in it, and the review it earned.
 *
 * Everything on this screen is the server's answer for this order and this
 * account only - the status is computed from the parts, the timeline is the
 * transitions that were recorded, and the review is the one this buyer wrote.
 */
export function OrderPage({ orderId, onBack }) {
  const [state, setState] = useState({ loading: true, order: null, error: null });

  const load = useCallback(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadOrder(orderId)
      .then((order) => {
        if (alive) setState({ loading: false, order, error: null });
      })
      .catch((error) => {
        if (alive) setState({ loading: false, order: null, error: error.message });
      });

    return () => {
      alive = false;
    };
  }, [orderId]);

  useEffect(() => load(), [load]);

  if (state.loading) {
    return (
      <main className="mx-auto w-full max-w-[920px] px-5 py-10 max-[560px]:px-3.5">
        <div className="grid gap-3" aria-hidden="true">
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
          <div className="h-40 animate-pulse rounded-lg border border-line bg-surface2" />
          <div className="h-56 animate-pulse rounded-lg border border-line bg-surface2" />
        </div>
      </main>
    );
  }

  if (state.error || !state.order) {
    return (
      <main className="mx-auto w-full max-w-[560px] px-5 py-16 max-[560px]:px-3.5">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <h1 className="text-[19px] font-extrabold">الطلب مش ظاهر</h1>
          <p className="mt-2 text-[13.5px] leading-[1.8] text-muted">
            {state.error || 'الطلب ده مش موجود على حسابك.'}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              جرّب تاني
            </Button>
            <Button size="sm" onClick={onBack}>
              كل الطلبات
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const order = state.order;

  return (
    <main className="mx-auto w-full max-w-[920px] px-5 py-8 max-[560px]:px-3.5">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 rounded-pill px-2 py-1 text-[13px] font-bold text-muted transition-colors hover:text-body"
      >
        <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        كل الطلبات
      </button>

      <header className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface p-5 shadow-1 max-[560px]:p-4">
        <div>
          <p className="text-[12.5px] font-bold text-muted">طلب رقم</p>
          <h1 className="font-head text-[22px] font-extrabold">{order.number}</h1>
          <p className="mt-1 text-[12.5px] text-muted">
            اتعمل في {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 max-[560px]:w-full">
          <StatusBadge status={order.status} />
          <p className="text-[13px] text-muted">
            الإجمالي{' '}
            <strong className="font-head text-[16px] font-extrabold text-body">
              {orderMoney(order.grandTotal)}
            </strong>
          </p>
        </div>
      </header>

      <div className="grid gap-4">
        <StatusTrail order={order} />
        <ReviewBlock order={order} onSaved={load} />

        <div className="grid gap-3">
          {order.sellers.map((seller) => (
            <SellerCard key={seller.id} seller={seller} />
          ))}
        </div>

        <AddressCard order={order} />
      </div>
    </main>
  );
}
