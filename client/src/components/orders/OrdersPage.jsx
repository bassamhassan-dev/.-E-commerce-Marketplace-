import { useEffect, useState } from 'react';

import { loadOrders } from '../../api/orders';
import { useAuth } from '../../context/AuthContext';
import { moneyFromMinor, toArabicDigits } from '../../lib/format';
import { dateText, statusLabel, statusTone } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

export const TONE_CLASS = {
  gold: 'bg-gold-tint text-gold-deep',
  link: 'bg-link-tint text-link-deep',
  danger: 'bg-danger-tint text-danger',
  quiet: 'bg-surface2 text-muted',
};

export function StatusBadge({ status }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pill px-2.5 py-1 font-head text-[11.5px] font-extrabold',
        TONE_CLASS[statusTone(status)],
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

/**
 * A cancelled order keeps the pieces and the amount it was placed with on its
 * seller orders, while the parent's live totals follow the parts still running
 * (OPEN-08). The row shows what the buyer ordered, and the badge says cancelled.
 */
function rowFigures(order) {
  if (order.status !== 'cancelled') {
    return { pieces: order.itemsCount, amount: order.grandTotal };
  }

  return {
    pieces: order.orderedItemsCount ?? order.itemsCount,
    amount: order.orderedTotal ?? order.grandTotal,
  };
}

/**
 * The buyer's orders: one row per checkout, with the state of every part of it
 * said once, in the same words the detail page uses.
 */
export function OrdersPage() {
  const { status, isSignedIn } = useAuth();
  const [state, setState] = useState({ orders: [], meta: null, loading: true, error: null });
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status === 'anonymous') {
      navigate('/signin?next=%2Forders', { replace: true });
    }
  }, [status]);

  useEffect(() => {
    if (!isSignedIn) return undefined;

    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadOrders({ page })
      .then((data) => {
        if (alive) {
          setState({ orders: data.orders, meta: data.meta ?? null, loading: false, error: null });
        }
      })
      .catch((error) => {
        if (alive) setState({ orders: [], meta: null, loading: false, error });
      });

    return () => {
      alive = false;
    };
  }, [isSignedIn, page, attempt]);

  if (status === 'loading' || (isSignedIn && state.loading)) {
    return (
      <main className="mx-auto w-full max-w-[880px] px-5 py-16 max-[560px]:px-3.5">
        <p className="text-[14px] text-muted">بنجيب طلباتك…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[880px] px-5 py-10 max-[560px]:px-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-extrabold">طلباتي</h1>
          <p className="mt-1.5 text-[14px] text-muted">
            كل طلب هنا ممكن يكون فيه أكتر من متجر، وكل متجر بيشحن لوحده.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/')}>
          كمل تسوّق
        </Button>
      </div>

      {state.error ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-danger-tint px-4 py-3 text-[13px] font-bold text-danger">
          <span>طلباتك مش راضية تتحمّل دلوقتي.</span>
          <button type="button" className="underline" onClick={() => setAttempt((n) => n + 1)}>
            حاول تاني
          </button>
        </div>
      ) : null}

      {!state.error && state.orders.length === 0 ? (
        <div className="mt-8 rounded-lg border border-line bg-surface p-8 text-center shadow-2">
          <p className="font-head text-[16px] font-extrabold">مفيش طلبات لسه</p>
          <p className="mt-1.5 text-[13.5px] text-muted">
            أول ما تأكد طلب، هتلاقيه هنا بحالته وكل تفاصيله.
          </p>
          <Button className="mt-5" onClick={() => navigate('/')}>
            ابدأ من السوق
          </Button>
        </div>
      ) : null}

      <ul className="mt-6 flex flex-col gap-3">
        {state.orders.map((order) => {
          const figures = rowFigures(order);

          return (
            <li key={order.id}>
              <button
                type="button"
                onClick={() => navigate('/orders/' + order.id)}
                className="w-full rounded-lg border border-line bg-surface p-4 text-start shadow-2 transition-colors duration-200 hover:border-line-strong"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-head text-[14px] font-extrabold">{order.number}</span>
                  <StatusBadge status={order.status} />
                </div>

                <p className="mt-1.5 text-[12.5px] text-muted">{dateText(order.createdAt)}</p>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="text-muted">
                    {(order.stores ?? [])
                      .map((store) => store.name)
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="font-head text-[14px] font-extrabold">
                    {toArabicDigits(figures.pieces)} قطعة · {moneyFromMinor(figures.amount)}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {state.meta && state.meta.pages > 1 ? (
        <div className="mt-5 flex items-center justify-between text-[13px]">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            السابق
          </Button>
          <span className="text-muted">
            صفحة {toArabicDigits(page)} من {toArabicDigits(state.meta.pages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= state.meta.pages}
            onClick={() => setPage((current) => current + 1)}
          >
            التالي
          </Button>
        </div>
      ) : null}
    </main>
  );
}
