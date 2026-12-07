import { ArrowRight, CircleCheck, MessageCircle, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';

import { startConversation } from '../../../api/chat';
import { loadSellerOrder, loadSellerStore, transitionSellerOrder } from '../../../api/seller';
import { formatMoney, nameOf, timeAgo, toArabicDigits } from '../../../lib/format';
import { cn } from '../../../lib/utils';
import { messagesPath, navigate } from '../../../lib/router';
import { orderStatus, paymentStatus } from '../../../lib/orderStatus';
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
    { to: 'confirmed', label: 'اقبل الطلب', tone: 'primary' },
    { to: 'cancelled', label: 'إلغاء الطلب', tone: 'quiet', needs: 'reason' },
  ],
  confirmed: [
    { to: 'processing', label: 'ابدأ التجهيز', tone: 'primary' },
    { to: 'cancelled', label: 'إلغاء الطلب', tone: 'quiet', needs: 'reason' },
  ],
  processing: [
    { to: 'shipped', label: 'سجّل الشحن', tone: 'primary', needs: 'shipping' },
    { to: 'cancelled', label: 'إلغاء الطلب', tone: 'quiet', needs: 'reason' },
  ],
  shipped: [
    { to: 'delivered', label: 'اتسلّم والكاش اتحصّل', tone: 'primary', needs: 'collected' },
    { to: 'delivery_failed', label: 'التوصيل فشل', tone: 'quiet', needs: 'reason' },
  ],
};

/**
 * The address as the buyer typed it. The governorate is stored as a slug, so the
 * server sends its name too, and it is only worth printing when it says
 * something the city did not.
 */
function addressLine(address) {
  if (!address) return '';

  const city = (address.city ?? '').trim();
  const area = (nameOf(address.governorateName) || address.governorate || '').trim();
  const sameArea = city.toLowerCase() === area.toLowerCase();

  return [
    address.street,
    address.building ? `عمارة ${toArabicDigits(address.building)}` : null,
    address.floor ? `دور ${toArabicDigits(address.floor)}` : null,
    address.apartment ? `شقة ${toArabicDigits(address.apartment)}` : null,
    city,
    sameArea ? null : area,
  ]
    .filter(Boolean)
    .join('، ');
}

const ACTOR = { seller: 'البائع', admin: 'الإدارة', customer: 'العميل', system: 'النظام' };

function Move({ move, order, store, onDone }) {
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

    try {
      const next = await transitionSellerOrder(order.id, body);
      onDone(next);
      setOpen(false);
    } catch (error) {
      setProblem(error.message || 'مش عارفين ننفّذ الحركة دي دلوقتي.');
    } finally {
      setBusy(false);
    }
  };

  if (!move.needs) {
    return (
      <Button
        type="button"
        variant={move.tone === 'primary' ? 'gold' : 'outline'}
        disabled={busy}
        onClick={send}
      >
        {busy ? 'بننفّذ…' : move.label}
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
        {move.label}
      </Button>
    );
  }

  return (
    <div className="w-full rounded-md border border-line bg-surface2 p-3">
      <p className="font-head text-[12.5px] font-extrabold text-body">{move.label}</p>

      {move.needs === 'reason' ? (
        <label className="mt-2 block">
          <span className="text-[11px] text-muted">السبب (اختياري، بيتسجل مع الحركة)</span>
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
            <span className="text-[11px] text-muted">شركة الشحن</span>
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
            <span className="text-[11px] text-muted">رقم التتبع</span>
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
            المبلغ اللي اتحصّل من العميل، بالجنيه (الإجمالي {formatMoney(order.total)})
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
          {busy ? 'بننفّذ…' : 'تأكيد'}
        </Button>
        <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
          إلغاء
        </Button>
      </div>
    </div>
  );
}

export function OrderScreen({ orderId }) {
  const [order, setOrder] = useState(null);
  const [chatProblem, setChatProblem] = useState(null);
  const [store, setStore] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;

    loadSellerOrder(orderId)
      .then((next) => {
        if (alive) setOrder(next);
      })
      .catch((problem) => {
        if (alive) setError(problem);
      });

    loadSellerStore()
      .then((next) => {
        if (alive) setStore(next);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [orderId]);

  const meta = order ? orderStatus(order.status) : null;
  const moves = order ? (MOVES[order.status] ?? []) : [];

  /* The buyer is one tap from the order they are waiting on: the same thread
     the product page opens, so the question and the answer stay together. */
  async function openChatWithBuyer() {
    if (!order?.customer?.id) return;

    try {
      const conversation = await startConversation({ userId: order.customer.id });
      navigate(messagesPath(conversation.id));
    } catch (problem) {
      setChatProblem(problem?.message || 'مش قادرين نفتح المحادثة دلوقتي');
    }
  }

  return (
    <SellerLayout
      current="orders"
      title={order ? `طلب ${order.parentOrder?.number ?? order.number}` : 'تفاصيل الطلب'}
      subtitle="كل حاجة عن الطلب: العميل، والحساب، والخطوة اللي بعدها."
    >
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => navigate('/seller/orders')}
          className="inline-flex w-fit items-center gap-1.5 rounded-sm px-1 py-1 font-head text-[12px] font-extrabold text-muted transition-colors hover:text-body"
        >
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          كل الطلبات
        </button>

        {error ? (
          <Panel title="الطلب مش راضي ييجي">
            <p className="text-[13px] text-muted">جرّب ترجع للطلبات وتفتحه تاني.</p>
          </Panel>
        ) : !order ? (
          <Skeleton className="h-[320px] w-full rounded-md" />
        ) : (
          <>
            <Panel
              title={order.parentOrder?.number ?? order.number}
              hint={`اتعمل ${timeAgo(order.createdAt)}`}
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
              <div className="grid gap-3 max-[900px]:grid-cols-1 [grid-template-columns:1.2fr_1fr]">
                <div>
                  <p className="font-head text-[12px] font-extrabold text-body">العميل</p>
                  <p className="mt-1 text-[12.5px] text-body">
                    {nameOf(order.shippingAddress?.recipientName) || 'عميل'}
                  </p>
                  {order.customer?.id ? (
                    <button
                      type="button"
                      onClick={openChatWithBuyer}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-[11.5px] font-extrabold text-body transition-colors hover:border-line-strong hover:bg-surface2"
                    >
                      <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                      كلّم العميل
                    </button>
                  ) : null}
                  {chatProblem ? (
                    <p className="mt-1 text-[11px] font-bold text-danger">{chatProblem}</p>
                  ) : null}
                  <p className="text-[11.5px] text-muted" dir="ltr">
                    {order.shippingAddress?.phone ?? order.contactPhone ?? ''}
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                    {addressLine(order.shippingAddress)}
                  </p>
                </div>

                <div className="rounded-md border border-line bg-surface2 p-3">
                  <p className="font-head text-[12px] font-extrabold text-body">الحساب</p>
                  <dl className="mt-1.5 flex flex-col gap-1 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">المنتجات</dt>
                      <dd className="font-bold text-body">{formatMoney(order.subtotal)}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">الشحن</dt>
                      <dd className="font-bold text-body">{formatMoney(order.shippingFee)}</dd>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-1.5">
                      <dt className="font-head text-[12px] font-extrabold text-body">الإجمالي</dt>
                      <dd className="font-head text-[13px] font-extrabold text-body">
                        {formatMoney(order.total)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-muted">
                        عمولة المنصة ({toArabicDigits((order.commissionRateBps ?? 0) / 100)}%)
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
                        {item.sku} — {toArabicDigits(item.quantity)} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <p className="shrink-0 font-head text-[12px] font-extrabold text-body">
                      {formatMoney(item.lineTotal)}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>

            {moves.length > 0 ? (
              <Panel
                title="الخطوة اللي بعدها"
                hint={meta.hint}
                action={<Truck className="h-4 w-4 text-muted" strokeWidth={2} aria-hidden="true" />}
              >
                <div className="flex flex-wrap items-start gap-2">
                  {moves.map((move) => (
                    <Move
                      key={move.to}
                      move={move}
                      order={order}
                      store={store}
                      onDone={(next) => setOrder(next)}
                    />
                  ))}
                </div>
              </Panel>
            ) : (
              <Panel title="الخطوة اللي بعدها" hint={meta.hint}>
                <p className="flex items-center gap-2 text-[12.5px] text-muted">
                  <CircleCheck className="h-4 w-4 text-link-deep" strokeWidth={2.2} aria-hidden="true" />
                  مفيش حركة مطلوبة منك على الطلب ده.
                </p>
              </Panel>
            )}

            {order.timeline?.length ? (
              <Panel title="اللي حصل في الطلب" hint="بالترتيب، من أول لحظة">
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
                            {placed ? 'العميل عمل الطلب' : orderStatus(step.to).label}
                            {placed ? null : (
                              <span className="text-[10.5px] font-bold text-muted">
                                {' — '}
                                {ACTOR[step.actorRole] ?? step.actorRole}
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
