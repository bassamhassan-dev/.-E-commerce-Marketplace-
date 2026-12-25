import { Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { loadReturns } from '../../api/returns';
import { useAuth } from '../../context/AuthContext';
import { registerCopy, useCopy } from '../../lib/copy';
import { returns } from '../../lib/copy/returns';
import { nameOf } from '../../lib/format';
import { formatDate, orderMoney } from '../../lib/orderStatus';
import { RETURN_STATUS_TONE, reasonKey, statusKey } from '../../lib/returns';
import { navigate } from '../../lib/router';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

registerCopy(returns);

function ReturnRow({ request }) {
  const t = useCopy();
  const store = nameOf(request.store?.name);

  return (
    <li>
      <article className="rounded-md border border-line bg-surface p-4 shadow-1 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2 max-[560px]:p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-head text-[15.5px] font-extrabold">{t(reasonKey(request.reason))}</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {store ? store + ' · ' : ''}
              {formatDate(request.requestedAt)}
            </p>
          </div>
          <Badge kind={RETURN_STATUS_TONE[request.status] ?? 'tint'} size="md">
            {t(statusKey(request.status))}
          </Badge>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-[12.5px] text-muted">
            {request.sellerOrder?.number
              ? t('ret.order', { number: request.sellerOrder.number })
              : ''}
            {request.refund ? ' · ' + orderMoney(request.refund.amount) : ''}
          </p>
          <Button size="sm" variant="outline" onClick={() => navigate('/returns/' + request.id)}>
            {t('ret.follow')}
          </Button>
        </div>
      </article>
    </li>
  );
}

/**
 * The buyer's returns, newest first: the door into a return they already opened,
 * so following it does not depend on finding the order again.
 */
export function ReturnsPage() {
  const t = useCopy();
  const { status, isSignedIn } = useAuth();
  const [state, setState] = useState({ loading: true, rows: [], error: null });

  const load = useCallback(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadReturns()
      .then(({ returns: rows }) => {
        if (alive) setState({ loading: false, rows, error: null });
      })
      .catch((error) => {
        if (alive) setState({ loading: false, rows: [], error: error.message });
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
        <div className="grid gap-3" aria-hidden="true">
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
        </div>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="mx-auto w-full max-w-[560px] px-5 py-16 max-[560px]:px-3.5">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <Undo2
            className="mx-auto h-12 w-12 text-line-strong"
            strokeWidth={1.4}
            aria-hidden="true"
          />
          <h1 className="mt-3 text-[20px] font-extrabold">{t('ret.signInTitle')}</h1>
          <p className="mt-2 text-[14px] leading-[1.8] text-muted">{t('ret.signInBody')}</p>
          <Button className="mt-5" onClick={() => navigate('/signin?next=/returns')}>
            {t('ret.signIn')}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[880px] px-5 py-8 max-[560px]:px-3.5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12.5px] font-bold text-muted">{t('ret.subtitle')}</p>
          <h1 className="font-head text-[24px] font-extrabold">{t('ret.title')}</h1>
        </div>
        <Button variant="quiet" size="sm" onClick={() => navigate('/orders')}>
          {t('ret.backToOrders')}
        </Button>
      </div>

      {state.loading ? (
        <div className="grid gap-3" aria-hidden="true">
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
        </div>
      ) : null}

      {!state.loading && state.error ? (
        <div className="rounded-md border border-line bg-surface p-6 text-center">
          <p className="text-[14px] font-bold text-danger">{t('ret.loadFailed')}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={load}>
            {t('ret.retry')}
          </Button>
        </div>
      ) : null}

      {!state.loading && !state.error && state.rows.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center shadow-1">
          <Undo2
            className="mx-auto h-12 w-12 text-line-strong"
            strokeWidth={1.4}
            aria-hidden="true"
          />
          <p className="mt-3 font-head text-[16px] font-extrabold">{t('ret.emptyTitle')}</p>
          <p className="mx-auto mt-1.5 max-w-[46ch] text-[13.5px] leading-[1.8] text-muted">
            {t('ret.emptyBody')}
          </p>
          <Button className="mt-4" onClick={() => navigate('/orders')}>
            {t('ret.backToOrders')}
          </Button>
        </div>
      ) : null}

      {!state.loading && state.rows.length > 0 ? (
        <ul className="grid gap-3">
          {state.rows.map((request) => (
            <ReturnRow key={request.id} request={request} />
          ))}
        </ul>
      ) : null}
    </main>
  );
}
