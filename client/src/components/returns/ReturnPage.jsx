import { ArrowRight, Loader2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { escalateReturn, loadReturn } from '../../api/returns';
import { registerCopy, useCopy } from '../../lib/copy';
import { returns } from '../../lib/copy/returns';
import { nameOf } from '../../lib/format';
import { formatDateTime, orderMoney } from '../../lib/orderStatus';
import { RETURN_STATUS_TONE, reasonKey, refundMethodKey, statusKey } from '../../lib/returns';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

registerCopy(returns);

const ROLE_KEY = {
  customer: 'ret.role.customer',
  seller: 'ret.role.seller',
  admin: 'ret.role.admin',
};

function StatusBadge({ status }) {
  const t = useCopy();

  return (
    <Badge kind={RETURN_STATUS_TONE[status] ?? 'tint'} size="md">
      {t(statusKey(status))}
    </Badge>
  );
}

/**
 * One return, in full: why it was asked for, who the parcel and the money are
 * waiting on, and the trail it walked.
 *
 * The screen decides nothing: every line on it is the server's answer, and the
 * only action it offers is the one the server would accept right now, which is
 * the appeal on a refusal.
 */
export function ReturnPage({ returnId, onBack }) {
  const t = useCopy();
  const [state, setState] = useState({ loading: true, request: null, error: null });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [appealError, setAppealError] = useState(null);

  const load = useCallback(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    loadReturn(returnId)
      .then((request) => {
        if (alive) setState({ loading: false, request, error: null });
      })
      .catch((error) => {
        if (alive) setState({ loading: false, request: null, error: error.message });
      });

    return () => {
      alive = false;
    };
  }, [returnId]);

  useEffect(() => load(), [load]);

  if (state.loading) {
    return (
      <main className="mx-auto w-full max-w-[920px] px-5 py-10 max-[560px]:px-3.5">
        <div className="grid gap-3" aria-hidden="true">
          <div className="h-24 animate-pulse rounded-lg border border-line bg-surface2" />
          <div className="h-40 animate-pulse rounded-lg border border-line bg-surface2" />
        </div>
      </main>
    );
  }

  if (state.error || !state.request) {
    return (
      <main className="mx-auto w-full max-w-[560px] px-5 py-16 max-[560px]:px-3.5">
        <div className="rounded-lg border border-line bg-surface p-7 text-center shadow-2">
          <Undo2
            className="mx-auto h-12 w-12 text-line-strong"
            strokeWidth={1.4}
            aria-hidden="true"
          />
          <h1 className="mt-3 text-[19px] font-extrabold">{t('ret.notFoundTitle')}</h1>
          <p className="mt-2 text-[13.5px] leading-[1.8] text-muted">
            {state.error || t('ret.notFoundBody')}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              {t('ret.retry')}
            </Button>
            <Button size="sm" onClick={onBack}>
              {t('ret.backToOrders')}
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const request = state.request;
  const store = nameOf(request.store?.name) || t('ret.backToOrders');
  const order = request.order;
  const refund = request.refund;

  const appeal = async () => {
    setBusy(true);
    setAppealError(null);

    try {
      const next = await escalateReturn(request.id, note.trim() || undefined);
      setState({ loading: false, request: next, error: null });
      setNote('');
    } catch (problem) {
      setAppealError(problem.message || t('ret.escalateFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[920px] px-5 py-8 max-[560px]:px-3.5">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 rounded-pill px-2 py-1 text-[13px] font-bold text-muted transition-colors hover:text-body"
      >
        <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        {t('ret.allReturns')}
      </button>

      <header className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-line bg-surface p-5 shadow-1 max-[560px]:p-4">
        <div>
          <p className="text-[12.5px] font-bold text-muted">{store}</p>
          <h1 className="font-head text-[22px] font-extrabold">{t(reasonKey(request.reason))}</h1>
          <p className="mt-1 text-[12.5px] text-muted">
            {t('ret.requestedAt', { when: formatDateTime(request.requestedAt) })}
            {order?.number ? ' · ' + t('ret.order', { number: order.number }) : ''}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <StatusBadge status={request.status} />
          <p className="text-[12px] text-muted">
            {request.reverseShippingPaidBy === 'seller'
              ? t('ret.shipBack.seller')
              : t('ret.shipBack.customer')}
          </p>
        </div>
      </header>

      <div className="grid gap-4">
        <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
          <h2 className="font-head text-[14px] font-extrabold">{t('ret.trailTitle')}</h2>
          <ol className="mt-3 grid gap-3">
            {(request.history ?? []).map((entry, index) => (
              <li key={`${entry.status}-${index}`} className="flex gap-3">
                <span
                  className={cn(
                    'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                    index === (request.history?.length ?? 0) - 1 ? 'bg-gold' : 'bg-line-strong',
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold">
                    {t(statusKey(entry.status))}
                    {entry.role ? (
                      <span className="font-normal text-muted">
                        {' · '}
                        {t(ROLE_KEY[entry.role] ?? 'ret.role.admin')}
                      </span>
                    ) : null}
                  </p>
                  {entry.note ? (
                    <p className="mt-0.5 text-[12px] leading-[1.7] text-muted">{entry.note}</p>
                  ) : null}
                  {entry.at ? (
                    <p className="mt-0.5 text-[11.5px] text-muted">{formatDateTime(entry.at)}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </section>

        {request.note ? (
          <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
            <h2 className="font-head text-[14px] font-extrabold">{t('ret.note')}</h2>
            <p className="mt-1.5 text-[13px] leading-[1.8] text-muted">{request.note}</p>
          </section>
        ) : null}

        {refund ? (
          <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
            <h2 className="font-head text-[14px] font-extrabold">{t('ret.refundTitle')}</h2>
            <div className="mt-2 grid gap-1.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-muted">{t('ret.refundAmount')}</span>
                <strong className="font-head text-[14px]">{orderMoney(refund.amount)}</strong>
              </div>
              <div className="flex items-center justify-between text-muted">
                <span>{t(refundMethodKey(refund.method))}</span>
                {refund.verifiedAt ? (
                  <Badge kind="link" size="md">
                    {t('ret.status.refunded')}
                  </Badge>
                ) : null}
              </div>
            </div>
            <p className="mt-2 text-[12px] leading-[1.7] text-muted">
              {refund.verifiedAt ? t('ret.refundVerified') : t('ret.refundRecorded')}
            </p>
          </section>
        ) : null}

        {request.status === 'rejected' ? (
          <section className="rounded-lg border border-line bg-surface p-4 shadow-1">
            <h2 className="font-head text-[14px] font-extrabold">{t('ret.escalate')}</h2>
            <p className="mt-1 text-[12.5px] leading-[1.7] text-muted">{t('ret.escalateHint')}</p>
            <label
              htmlFor="return-appeal"
              className="mt-3 mb-1.5 block text-[12.5px] font-extrabold text-muted"
            >
              {t('ret.escalateNote')}
            </label>
            <textarea
              id="return-appeal"
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-[76px] w-full rounded-sm border border-line bg-surface2 px-3 py-2 text-[13.5px] outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
            />
            {appealError ? (
              <p className="mt-2 text-[12px] font-bold text-danger">{appealError}</p>
            ) : null}
            <div className="mt-3 flex justify-end">
              <Button
                size="sm"
                variant="dark"
                onClick={appeal}
                disabled={busy}
                aria-busy={busy || undefined}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                ) : null}
                {busy ? t('ret.escalating') : t('ret.escalateSubmit')}
              </Button>
            </div>
          </section>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => (order?.id ? navigate('/orders/' + order.id) : onBack())}
          >
            {t('ret.backToOrders')}
          </Button>
        </div>
      </div>
    </main>
  );
}
