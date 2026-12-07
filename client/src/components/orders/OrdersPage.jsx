import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Package, Star } from 'lucide-react';

import { loadOrders } from '../../api/account';
import { useAuth } from '../../context/AuthContext';
import { toArabicDigits } from '../../lib/format';
import { formatDate, orderMoney, statusInfo } from '../../lib/orderStatus';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

function StatusBadge({ status }) {
  const info = statusInfo(status);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 font-head text-[11.5px] font-extrabold',
        info.tone === 'gold' && 'bg-gold text-ink',
        info.tone === 'tint' && 'bg-link-tint text-link-deep',
        info.tone === 'ink' && 'bg-ink text-paper',
        info.tone === 'link' && 'bg-link text-white',
        info.tone === 'danger' && 'bg-danger-tint text-danger',
        info.tone === 'muted' && 'bg-surface2 text-muted',
      )}
    >
      {info.label}
    </span>
  );
}

/**
 * A cancelled order keeps the pieces and the amount it was placed with on its
 * seller orders, while the parent's own totals follow the parts still running
 * (OPEN-08). The row shows what the buyer ordered, and the badge says cancelled.
 */
function figures(order) {
  if (order.status !== 'cancelled') return { pieces: order.itemsCount, total: order.grandTotal };

  return {
    pieces: order.orderedItemsCount ?? order.itemsCount,
    total: order.orderedTotal ?? order.grandTotal,
  };
}

function OrderRow({ order, onOpen }) {
  const stores = (order.stores ?? []).map((store) => store.name?.ar ?? store.name).filter(Boolean);
  const { pieces, total } = figures(order);

  return (
    <li>
      <article className="rounded-md border border-line bg-surface p-4 shadow-1 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2 max-[560px]:p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-head text-[15.5px] font-extrabold">{order.number}</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {formatDate(order.createdAt)} · {toArabicDigits(pieces)} قطعة
              {stores.length ? ' · ' + stores.join('، ') : ''}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-muted">الإجمالي</span>
            <strong className="font-head text-[15px] font-extrabold">{orderMoney(total)}</strong>
          </div>

          <div className="flex items-center gap-2">
            {order.status === 'delivered' && !order.reviewed ? (
              <span className="inline-flex items-center gap-1 rounded-pill bg-gold-tint px-2.5 py-1 text-[11.5px] font-extrabold text-gold-deep">
                <Star
                  className="h-3.5 w-3.5 fill-gold-deep text-gold-deep"
                  strokeWidth={0}
                  aria-hidden="true"
                />
                مستني تقييمك
              </span>
            ) : null}
            <Button variant="outline" size="sm" onClick={() => onOpen(order.id)}>
              تفاصيل الطلب
            </Button>
          </div>
        </div>
      </article>
    </li>
  );
}

function LoadingRows() {
  return (
    <ul className="grid gap-3" aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <li
          key={row}
          className="h-[118px] animate-pulse rounded-md border border-line bg-surface2"
        />
      ))}
    </ul>
  );
}

/**
 * "طلباتي": the customer's own orders, newest first.
 *
 * A signed-out visitor is asked to sign in rather than shown an empty list: an
 * empty list would say "you never bought anything", which is not what a 401
 * means.
 */
export function OrdersPage() {
  const { status, isSignedIn } = useAuth();
  const [state, setState] = useState({ loading: true, orders: [], error: null, meta: null });

  const load = useCallback(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadOrders()
      .then((data) => {
        if (!alive) return;
        setState({
          loading: false,
          orders: data.orders ?? [],
          error: null,
          meta: data.meta ?? null,
        });
      })
      .catch((error) => {
        if (!alive) return;
        setState({ loading: false, orders: [], error: error.message, meta: null });
      });

    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!isSignedIn) return undefined;
    return load();
  }, [isSignedIn, load]);

  if (status === 'loading') {
    return (
      <main className="mx-auto w-full max-w-[880px] px-5 py-10 max-[560px]:px-3.5">
        <LoadingRows />
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto w-full max-w-[560px] px-5 py-16 max-[560px]:px-3.5">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <Package
            className="mx-auto h-12 w-12 text-line-strong"
            strokeWidth={1.4}
            aria-hidden="true"
          />
          <h1 className="mt-3 text-[20px] font-extrabold">طلباتك محتاجة تسجيل دخول</h1>
          <p className="mt-2 text-[14px] leading-[1.8] text-muted">
            سجّل دخولك عشان تشوف طلباتك، تتابع الشحنة، وتقيّم اللي وصلك.
          </p>
          <Button className="mt-5" onClick={() => navigate('/signin?next=/orders')}>
            تسجيل الدخول
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[880px] px-5 py-8 max-[560px]:px-3.5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12.5px] font-bold text-muted">حسابك</p>
          <h1 className="font-head text-[24px] font-extrabold">طلباتي</h1>
        </div>
        <Button variant="quiet" size="sm" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          كمل تسوّق
        </Button>
      </div>

      {state.loading ? <LoadingRows /> : null}

      {!state.loading && state.error ? (
        <div className="rounded-md border border-line bg-surface p-6 text-center">
          <p className="text-[14px] font-bold text-danger">{state.error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            جرّب تاني
          </Button>
        </div>
      ) : null}

      {!state.loading && !state.error && state.orders.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center shadow-1">
          <Package
            className="mx-auto h-12 w-12 text-line-strong"
            strokeWidth={1.4}
            aria-hidden="true"
          />
          <p className="mt-3 font-head text-[16px] font-extrabold">مفيش طلبات لسه</p>
          <p className="mt-1.5 text-[13.5px] text-muted">
            أول ما تعمل طلب، هتلاقيه هنا بحالته وتفاصيله.
          </p>
          <Button className="mt-4" onClick={() => navigate('/')}>
            ابدأ من العروض
          </Button>
        </div>
      ) : null}

      {!state.loading && state.orders.length > 0 ? (
        <ul className="grid gap-3">
          {state.orders.map((order) => (
            <OrderRow key={order.id} order={order} onOpen={(id) => navigate('/orders/' + id)} />
          ))}
        </ul>
      ) : null}
    </main>
  );
}
