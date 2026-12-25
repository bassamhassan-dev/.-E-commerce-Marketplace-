import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, MapPin, Phone, Truck } from 'lucide-react';

import { loadOrder } from '../../api/account';
import { cancelOrder } from '../../api/orders';
import { loadReturns } from '../../api/returns';
import { useCopy } from '../../lib/copy';
import { nameOf, toDigits } from '../../lib/format';
import {
  deliveryText,
  formatDateTime,
  isCancellable,
  orderMoney,
  statusInfo,
} from '../../lib/orderStatus';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { ReturnAction } from '../returns/ReturnAction';
import { ReviewBlock } from './ReviewBlock';
import { StatusTrail } from './StatusTrail';
import { imageUrl } from '../../lib/image';

import { orders } from '../../lib/copy/orders';
import { registerCopy } from '../../lib/copy';

/* This screen's words come with its chunk: the storefront carries none of them. */
registerCopy(orders);

const TRACKING_LABEL = {
  picked_up: { ar: 'شركة الشحن استلمت الشحنة', en: 'The carrier has the parcel' },
  in_transit: { ar: 'في الطريق', en: 'On the way' },
  out_for_delivery: { ar: 'مع المندوب', en: 'With the courier' },
  delivered: { ar: 'وصلت', en: 'Arrived' },
  delivery_failed: { ar: 'محاولة تسليم فشلت', en: 'A delivery attempt failed' },
  returned_to_sender: { ar: 'رجعت للمتجر', en: 'Went back to the shop' },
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

function SellerCard({ seller, existing, onOpened }) {
  const t = useCopy();
  const store = nameOf(seller.store?.name) || t('order.storeFallback');
  const shipment = seller.shipment;
  const tracking = shipment?.trackingStatus;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface shadow-1">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface2 px-4 py-3">
        <div>
          <p className="font-head text-[14.5px] font-extrabold">{store}</p>
          <p className="text-[11.5px] text-muted">{t('order.number', { number: seller.number })}</p>
        </div>
        <StatusBadge status={seller.status} />
      </header>

      <ul className="divide-y divide-line">
        {seller.items.map((item, index) => (
          <li key={`${item.sku}-${index}`} className="flex items-center gap-3 px-4 py-3">
            <img
              src={
                imageUrl(item.image, 'thumb') ||
                'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg'
              }
              alt=""
              width={56}
              height={56}
              loading="lazy"
              className="h-14 w-14 shrink-0 rounded-sm bg-surface2 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="clamp-2 text-[13.5px] font-bold leading-[1.5]">
                {nameOf(item.name) || t('order.itemFallback')}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {Object.values(item.attributes ?? {}).join(' • ') || item.sku}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {toDigits(item.quantity)} × {orderMoney(item.unitPrice)}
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
          <span>{t('order.shipping')}</span>
          <span>{orderMoney(seller.shippingFee)}</span>
        </div>
        <div className="flex items-center justify-between text-muted">
          <span>{t('order.window')}</span>
          <span>{deliveryText(seller.deliveryDuration)}</span>
        </div>
        <div className="flex items-center justify-between font-bold">
          <span>{t('order.storeTotal')}</span>
          <span className="font-head text-[14px]">{orderMoney(seller.total)}</span>
        </div>

        {shipment?.shippingCompany || tracking ? (
          <div className="mt-2 rounded-sm bg-surface2 px-3 py-2">
            <p className="flex items-center gap-1.5 font-head text-[12.5px] font-extrabold">
              <Truck className="h-4 w-4 text-gold-deep" strokeWidth={2} aria-hidden="true" />
              {shipment?.shippingCompany ?? t('order.carrier')}
              {tracking ? (
                <span className="font-bold text-muted">
                  — {nameOf(TRACKING_LABEL[tracking]) ?? tracking}
                </span>
              ) : null}
            </p>
            {shipment?.trackingNumber ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted">
                {t('order.tracking', { number: shipment.trackingNumber })}
                {shipment.trackingUrl ? (
                  <a
                    href={shipment.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-link-text hover:underline"
                  >
                    {t('order.track')}
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </a>
                ) : null}
              </p>
            ) : null}
          </div>
        ) : null}

        <ReturnAction seller={seller} existing={existing} onOpened={onOpened} />
      </footer>
    </section>
  );
}

function AddressCard({ order }) {
  const t = useCopy();
  const address = order.address ?? {};

  return (
    <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
      <h2 className="mb-2 flex items-center gap-1.5 font-head text-[14.5px] font-extrabold">
        <MapPin className="h-4 w-4 text-gold-deep" strokeWidth={2} aria-hidden="true" />
        {t('order.address')}
      </h2>
      <p className="text-[13.5px] font-bold">{address.recipientName}</p>
      <p className="mt-1 text-[13px] leading-[1.8] text-muted">
        {[
          address.street,
          address.building && t('order.building', { n: address.building }),
          address.floor && t('order.floor', { n: address.floor }),
          address.apartment && t('order.apartment', { n: address.apartment }),
          address.city,
        ]
          .filter(Boolean)
          .join(t('order.listSep'))}
      </p>
      {order.contactPhone ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted">
          <Phone className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {order.contactPhone}
        </p>
      ) : null}
      {address.notes ? (
        <p className="mt-1.5 text-[12.5px] text-muted">
          {t('order.notes', { notes: address.notes })}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Cancelling is the buyer's while the store has not started preparing: Pending
 * or Confirmed. The sentence says which state the order is in, that it can be
 * stopped now, and where that stops. The reason is optional.
 */
function CancelPanel({ order, onDone }) {
  const t = useCopy();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  if (!isCancellable(order.status)) return null;

  const submit = async () => {
    setFailure(null);
    setBusy(true);

    try {
      await cancelOrder(order.id, reason.trim() || undefined);
      setConfirming(false);
      setReason('');
      onDone();
    } catch (error) {
      setFailure(
        error.code === 'ORDER_NOT_CANCELLABLE'
          ? t('order.cannotCancel')
          : error.message || t('order.cancelFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
      {confirming ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13.5px] font-extrabold">{t('order.confirmCancel')}</p>
          <p className="text-[12.5px] leading-[1.8] text-muted">{t('order.cancelBody')}</p>
          <label className="flex flex-col gap-1 text-[12.5px] font-bold">
            {t('order.cancelReason')}
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
              maxLength={300}
              className="w-full rounded-sm border border-line bg-surface2 px-3 py-2 text-[13px] font-normal text-body outline-none transition-colors duration-200 placeholder:text-placeholder focus:border-gold focus:ring-2 focus:ring-gold/25"
              placeholder={t('order.cancelReasonPlaceholder')}
            />
          </label>
          {failure ? (
            <p className="rounded-sm bg-danger-tint px-3 py-2 text-[12.5px] font-bold text-danger">
              {failure}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirming(false)}>
              {t('order.back')}
            </Button>
            <Button
              size="sm"
              variant="dark"
              disabled={busy}
              onClick={submit}
              aria-busy={busy || undefined}
            >
              {busy ? t('order.cancelling') : t('order.confirmCancelAction')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted">
            {t('order.cancelNote', { status: statusInfo(order.status).label })}
          </p>
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            {t('order.cancel')}
          </Button>
        </div>
      )}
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
  const t = useCopy();
  const [state, setState] = useState({ loading: true, order: null, error: null });
  const [returnsBySellerOrder, setReturnsBySellerOrder] = useState({});

  /**
   * The returns this buyer already opened, so a parcel that has one shows it
   * instead of an action that would only be refused. A failure here is silent
   * on purpose: the order itself still reads, and the server refuses a second
   * return anyway.
   */
  const loadMyReturns = useCallback(() => {
    let alive = true;

    loadReturns({ limit: 50 })
      .then(({ returns: rows }) => {
        if (!alive) return;
        const map = {};
        for (const row of rows) {
          if (row.sellerOrder?.id) map[row.sellerOrder.id] = row;
        }
        setReturnsBySellerOrder(map);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => loadMyReturns(), [loadMyReturns]);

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
          <h1 className="text-[19px] font-extrabold">{t('order.notFoundTitle')}</h1>
          <p className="mt-2 text-[13.5px] leading-[1.8] text-muted">
            {state.error || t('order.notFoundBody')}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              {t('order.retry')}
            </Button>
            <Button size="sm" onClick={onBack}>
              {t('order.allOrders')}
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const order = state.order;

  // A fully cancelled order keeps what was ordered on its seller orders; the
  // parent's own total follows the parts still running and reads zero (OPEN-08).
  const cancelled = order.status === 'cancelled';
  const orderedTotal = order.sellers.reduce((sum, seller) => sum + (seller.total?.amount ?? 0), 0);
  const shownTotal = cancelled
    ? { amount: orderedTotal, currency: order.currency }
    : order.grandTotal;

  return (
    <main className="mx-auto w-full max-w-[920px] px-5 py-8 max-[560px]:px-3.5">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 rounded-pill px-2 py-1 text-[13px] font-bold text-muted transition-colors hover:text-body"
      >
        <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        {t('order.allOrders')}
      </button>

      <header className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface p-5 shadow-1 max-[560px]:p-4">
        <div>
          <p className="text-[12.5px] font-bold text-muted">{t('order.numberLabel')}</p>
          <h1 className="font-head text-[22px] font-extrabold">{order.number}</h1>
          <p className="mt-1 text-[12.5px] text-muted">
            {t('order.placedAt', { when: formatDateTime(order.createdAt) })}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 max-[560px]:w-full">
          <StatusBadge status={order.status} />
          <p className="text-[13px] text-muted">
            {t('order.total')}{' '}
            <strong className="font-head text-[16px] font-extrabold text-body">
              {orderMoney(shownTotal)}
            </strong>
          </p>
        </div>
      </header>

      <div className="grid gap-4">
        <StatusTrail order={order} />
        <CancelPanel order={order} onDone={load} />
        <ReviewBlock order={order} onSaved={load} />

        <div className="grid gap-3">
          {order.sellers.map((seller) => (
            <SellerCard
              key={seller.id}
              seller={seller}
              existing={returnsBySellerOrder[seller.id] ?? null}
              onOpened={loadMyReturns}
            />
          ))}
        </div>

        <AddressCard order={order} />
      </div>
    </main>
  );
}
