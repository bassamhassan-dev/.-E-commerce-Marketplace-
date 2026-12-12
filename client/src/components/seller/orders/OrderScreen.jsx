import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { ArrowRight, CircleCheck, MessageCircle, Truck } from 'lucide-react';
import { useState } from 'react';

import { startConversation } from '../../../api/chat';
import { loadSellerOrder, loadSellerStore, transitionSellerOrder } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { formatCount, formatMoney, nameOf, timeAgo } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { messagesPath, navigate } from '../../../lib/router';
import { orderStatus, paymentStatus } from '../../../lib/orderStatus';
import { sellerMessage } from '../../../lib/sellerError';
import { useToast } from '../../../stores/toast';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { Panel } from '../../backoffice/Panel';
import { SellerLayout } from '../SellerLayout';

const CHIP = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  link: 'border-link/30 bg-link-tint text-link-deep',
  tint: 'border-line bg-surface2 text-body',
  muted: 'border-line bg-surface2 text-muted',
  danger: 'border-danger/35 bg-danger-tint text-danger',
  crimson: 'border-danger/35 bg-danger-tint text-danger',
};

/**
 * What the shop can do from where the order stands.
 *
 * The state machine lives on the server and it is the guard; this is the same
 * map written for the person holding the parcel, so the buttons offered are the
 * moves that exist rather than every move the API knows.
 */
const MOVES = {
  pending: [
    { to: 'confirmed', label: 'bo.move.accept', tone: 'primary' },
    { to: 'cancelled', label: 'bo.move.cancel', tone: 'quiet', needs: 'reason' },
  ],
  confirmed: [
    { to: 'processing', label: 'bo.move.start', tone: 'primary' },
    { to: 'cancelled', label: 'bo.move.cancel', tone: 'quiet', needs: 'reason' },
  ],
  processing: [
    { to: 'shipped', label: 'bo.move.ship', tone: 'primary', needs: 'shipping' },
    { to: 'cancelled', label: 'bo.move.cancel', tone: 'quiet', needs: 'reason' },
  ],
  shipped: [
    { to: 'delivered', label: 'bo.move.delivered', tone: 'primary', needs: 'collected' },
    { to: 'delivery_failed', label: 'bo.move.failed', tone: 'quiet', needs: 'reason' },
  ],
};

/**
 * How often the open order re-reads itself.
 *
 * The customer can cancel while the seller has the page open, and a courier
 * event can move the parcel: the screen reads the order again on its own so the
 * buttons offered are the ones that still exist.
 */
const LIVE_MS = 20_000;

/**
 * The address as the buyer typed it. The governorate is stored as a slug, so the
 * server sends its name too, and it is only worth printing when it says
 * something the city did not.
 */
function addressLine(address, t) {
  if (!address) return '';

  const city = (address.city ?? '').trim();
  const area = (nameOf(address.governorateName) || address.governorate || '').trim();
  const sameArea = city.toLowerCase() === area.toLowerCase();

  return [
    address.street,
    address.building ? t('bo.addr.building', { n: formatCount(address.building) }) : null,
    address.floor ? t('bo.addr.floor', { n: formatCount(address.floor) }) : null,
    address.apartment ? t('bo.addr.apartment', { n: formatCount(address.apartment) }) : null,
    city,
    sameArea ? null : area,
  ]
    .filter(Boolean)
    .join(t('bo.listSep'));
}

const ACTOR = {
  seller: 'bo.actor.seller',
  admin: 'bo.actor.admin',
  customer: 'bo.actor.customer',
  system: 'bo.actor.system',
};

function Move({ move, order, store, onMove }) {
  const t = useCopy();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [reason, setReason] = useState('');
  const [company, setCompany] = useState(store?.shippingCompanies?.[0]?.name ?? '');
  const [tracking, setTracking] = useState('');
  const [collected, setCollected] = useState(String((order.total?.amount ?? 0) / 100));

  const send = async () => {
    setBusy(true);
    setProblem(null);

    const body = { to: move.to };
    if (move.needs === 'reason') body.reason = reason.trim();
    if (move.needs === 'shipping') {
      body.shippingCompany = company;
      body.trackingNumber = tracking.trim();
    }
    if (move.needs === 'collected') body.collectedAmount = Math.round(Number(collected) * 100);

    /* The parent owns the write and the re-read, so the message that comes back
       is the one the seller reads: the server's own English sentence never
       reaches this screen. */
    const answer = await onMove(move, body);

    setBusy(false);
    if (answer.problem) setProblem(answer.problem);
    else setOpen(false);
  };

  if (!move.needs) {
    return (
      <Button
        type="button"
        variant={move.tone === 'primary' ? 'gold' : 'outline'}
        disabled={busy}
        onClick={send}
      >
        {busy ? t('bo.order.working') : t(move.label)}
      </Button>
    );
  }

  if (!open) {
    return (
      <Button
        type="button"
        variant={move.tone === 'primary' ? 'gold' : 'outline'}
        onClick={() => setOpen(true)}
      >
        {t(move.label)}
      </Button>
    );
  }

  return (
    <div className="w-full rounded-md border border-line bg-surface2 p-3">
      <p className="font-head text-[12.5px] font-extrabold text-body">{t(move.label)}</p>

      {move.needs === 'reason' ? (
        <label className="mt-2 block">
          <span className="text-[11px] text-muted">{t('bo.order.reason')}</span>
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            className="mt-1 w-full rounded-sm border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-body"
          />
        </label>
      ) : null}

      {move.needs === 'shipping' ? (
        <div className="mt-2 flex flex-col gap-2">
          <label className="block">
            <span className="text-[11px] text-muted">{t('bo.order.courier')}</span>
            <select
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className="mt-1 w-full rounded-sm border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-body"
            >
              {(store?.shippingCompanies ?? []).map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] text-muted">{t('bo.order.tracking')}</span>
            <input
              value={tracking}
              onChange={(event) => setTracking(event.target.value)}
              maxLength={60}
              dir="ltr"
              className="mt-1 w-full rounded-sm border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-body"
            />
          </label>
        </div>
      ) : null}

      {move.needs === 'collected' ? (
        <label className="mt-2 block">
          <span className="text-[11px] text-muted">
            {t('bo.order.collectedHint', { total: formatMoney(order.total) })}
          </span>
          <input
            value={collected}
            onChange={(event) => setCollected(event.target.value)}
            inputMode="decimal"
            dir="ltr"
            className="mt-1 w-full rounded-sm border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-body"
          />
        </label>
      ) : null}

      {problem ? <p className="mt-2 text-[11.5px] text-danger">{problem}</p> : null}

      <div className="mt-2.5 flex items-center gap-2">
        <Button type="button" onClick={send} disabled={busy}>
          {busy ? t('bo.order.working') : t('bo.order.confirm')}
        </Button>
        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
          {t('bo.order.cancelButton')}
        </Button>
      </div>
    </div>
  );
}

export function OrderScreen({ orderId }) {
  const t = useCopy();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [chatProblem, setChatProblem] = useState(null);

  /* The order is the cache's, and the write answers with the row it changed, so
     the status, the next move and the history all move together the moment the
     server answers. Nothing here needs a manual reload. */
  const {
    data: order,
    error: loadProblem,
    isPending,
  } = useQuery({
    queryKey: ['seller-order', orderId],
    queryFn: () => loadSellerOrder(orderId),
    refetchInterval: LIVE_MS,
  });

  /* The store only changes in its settings; it is read once per visit. */
  const { data: store } = useQuery({
    queryKey: ['seller-store'],
    queryFn: () => loadSellerStore(),
    staleTime: 5 * 60 * 1000,
  });

  const meta = order ? orderStatus(order.status) : null;
  const moves = order ? (MOVES[order.status] ?? []) : [];
  /* A notification lands here and the seller came to press one button, so on a
     phone the next step sits directly under the status, above the customer and
     the items. On a wide screen the card keeps its place under the order. */
  const phone = useMediaQuery('(max-width: 900px)');
  const error = loadProblem ? sellerMessage(loadProblem, t) : null;

  /**
   * One move, and what the seller is told about it.
   *
   * A write can land and still lose its answer: a slow API, a dropped
   * connection, a timeout. That is exactly the state the seller was stuck in,
   * a status that had changed on the server while the screen still showed the
   * old one. So a failed write is never reported as a failure on its own: the
   * order is read again first, and only a state that really did not move is
   * called a failure.
   */
  async function runMove(move, body) {
    const before = order?.status;

    try {
      const next = await transitionSellerOrder(orderId, { to: move.to, ...body });
      queryClient.setQueryData(['seller-order', orderId], next);
      queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
      toast.show(t('bo.order.moved', { status: orderStatus(next.status).label }));

      return { problem: null };
    } catch (problem) {
      const fresh = await loadSellerOrder(orderId).catch(() => null);

      if (fresh) {
        queryClient.setQueryData(['seller-order', orderId], fresh);
        queryClient.invalidateQueries({ queryKey: ['seller-orders'] });

        if (fresh.status === move.to) {
          toast.show(t('bo.order.moved', { status: orderStatus(fresh.status).label }));

          return { problem: null };
        }

        if (fresh.status !== before) return { problem: t('bo.order.stateChanged') };
      }

      return { problem: sellerMessage(problem, t, 'bo.order.moveFailed') };
    }
  }

  /* The buyer is one tap from the order they are waiting on: the same thread
     the product page opens, so the question and the answer stay together. */
  async function openChatWithBuyer() {
    if (!order?.customer?.id) return;

    try {
      const conversation = await startConversation({ userId: order.customer.id });
      navigate(messagesPath(conversation.id));
    } catch (problem) {
      setChatProblem(sellerMessage(problem, t, 'bo.order.chatFailed'));
    }
  }

  /* One block, built once, placed by the breakpoint: inside the order card on a
     phone, its own card under the order on a wide screen. */
  const nextStep = (flat) => (
    <Panel
      title={t('bo.order.next')}
      hint={meta.hint}
      className={flat ? 'border-0 bg-transparent shadow-none' : undefined}
      bodyClassName={flat ? 'px-0 py-0' : undefined}
      action={
        flat ? null : <Truck className="h-4 w-4 text-muted" strokeWidth={2} aria-hidden="true" />
      }
    >
      {moves.length > 0 ? (
        <div className="flex flex-wrap items-start gap-2">
          {moves.map((move) => (
            <Move key={move.to} move={move} order={order} store={store} onMove={runMove} />
          ))}
        </div>
      ) : (
        <p className="flex items-center gap-2 text-[12.5px] text-muted">
          <CircleCheck className="h-4 w-4 text-link-deep" strokeWidth={2.2} aria-hidden="true" />
          {t('bo.order.nothingToDo')}
        </p>
      )}
    </Panel>
  );

  return (
    <SellerLayout
      current="orders"
      title={
        order
          ? t('bo.order.titleNumber', { number: order.parentOrder?.number ?? order.number })
          : t('bo.order.title')
      }
      subtitle={t('bo.order.subtitle')}
    >
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => navigate('/seller/orders')}
          className="inline-flex w-fit items-center gap-1.5 rounded-sm px-1 py-1 font-head text-[12px] font-extrabold text-muted transition-colors hover:text-body"
        >
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          {t('bo.order.all')}
        </button>

        {error ? (
          <Panel title={t('bo.order.loadFailed')}>
            <p className="text-[13px] text-danger">{error}</p>
            <p className="mt-1 text-[12.5px] text-muted">{t('bo.order.loadFailedHint')}</p>
          </Panel>
        ) : isPending || !order ? (
          <Skeleton className="h-[320px] w-full rounded-md" />
        ) : (
          <>
            <Panel
              title={order.parentOrder?.number ?? order.number}
              hint={t('bo.order.placedAt', { when: timeAgo(order.createdAt) })}
              action={
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'rounded-pill border px-2.5 py-1 font-head text-[11px] font-extrabold',
                      CHIP[meta.tone] ?? CHIP.muted,
                    )}
                  >
                    {meta.label}
                  </span>
                  <span className="rounded-pill border border-line bg-surface2 px-2.5 py-1 font-head text-[11px] font-extrabold text-muted">
                    {paymentStatus(order.paymentStatus).label}
                  </span>
                </div>
              }
            >
              {phone ? <div className="mb-3">{nextStep(true)}</div> : null}

              <div className="grid gap-3 max-[900px]:grid-cols-1 [grid-template-columns:1.2fr_1fr]">
                <div>
                  <p className="font-head text-[12px] font-extrabold text-body">
                    {t('bo.order.customer')}
                  </p>
                  <p className="mt-1 text-[12.5px] text-body">
                    {nameOf(order.shippingAddress?.recipientName) || t('bo.dash.customer')}
                  </p>
                  {order.customer?.id ? (
                    <button
                      type="button"
                      onClick={openChatWithBuyer}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-[11.5px] font-extrabold text-body transition-colors hover:border-line-strong hover:bg-surface2"
                    >
                      <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                      {t('bo.order.message')}
                    </button>
                  ) : null}
                  {chatProblem ? (
                    <p className="mt-1 text-[11px] font-bold text-danger">{chatProblem}</p>
                  ) : null}
                  <p className="text-[11.5px] text-muted" dir="ltr">
                    {order.shippingAddress?.phone ?? order.contactPhone ?? ''}
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                    {addressLine(order.shippingAddress, t)}
                  </p>
                </div>

                <div className="rounded-md border border-line bg-surface2 p-3">
                  <p className="font-head text-[12px] font-extrabold text-body">
                    {t('bo.order.totals')}
                  </p>
                  <dl className="mt-1.5 flex flex-col gap-1 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">{t('bo.order.items')}</dt>
                      <dd className="font-bold text-body">{formatMoney(order.subtotal)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">{t('bo.order.shipping')}</dt>
                      <dd className="font-bold text-body">{formatMoney(order.shippingFee)}</dd>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-1.5">
                      <dt className="font-head text-[12px] font-extrabold text-body">
                        {t('bo.order.total')}
                      </dt>
                      <dd className="font-head text-[13px] font-extrabold text-body">
                        {formatMoney(order.total)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">
                        {t('bo.order.commission', {
                          pct: formatCount((order.commissionRateBps ?? 0) / 100),
                        })}
                      </dt>
                      <dd className="font-bold text-body">{formatMoney(order.commissionAmount)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <ul className="mt-3 flex flex-col">
                {order.items.map((item) => (
                  <li
                    key={item.id ?? item.sku}
                    className="flex items-center gap-2.5 border-b border-line py-2.5 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-head text-[12.5px] font-extrabold text-body">
                        {nameOf(item.name)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted" dir="ltr">
                        {item.sku} — {formatCount(item.quantity)} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <p className="shrink-0 font-head text-[12px] font-extrabold text-body">
                      {formatMoney(item.lineTotal)}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>

            {phone ? null : nextStep(false)}

            {order.timeline?.length ? (
              <Panel title={t('bo.order.history')} hint={t('bo.order.historyHint')}>
                <ul className="flex flex-col">
                  {order.timeline.map((step, index) => {
                    // The first line is the customer placing the order, not a
                    // state: the state itself is the chip at the top of the page.
                    const placed = step.from === 'none';

                    return (
                      <li
                        key={`${step.to}-${index}`}
                        className="flex items-start gap-2.5 border-b border-line py-2 last:border-0"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-pill bg-gold" />
                        <div className="min-w-0 flex-1">
                          <p className="font-head text-[12px] font-extrabold text-body">
                            {placed ? t('bo.order.placed') : orderStatus(step.to).label}
                            {placed ? null : (
                              <span className="text-[10.5px] font-bold text-muted">
                                {' — '}
                                {ACTOR[step.actorRole] ? t(ACTOR[step.actorRole]) : step.actorRole}
                              </span>
                            )}
                          </p>
                          {step.reason ? (
                            <p className="mt-0.5 text-[11px] text-muted">{step.reason}</p>
                          ) : null}
                        </div>
                        <p className="shrink-0 text-[10.5px] text-muted">{timeAgo(step.at)}</p>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            ) : null}
          </>
        )}
      </div>
    </SellerLayout>
  );
}
