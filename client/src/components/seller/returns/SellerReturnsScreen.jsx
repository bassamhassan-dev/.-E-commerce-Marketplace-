import { Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { decideSellerReturn, loadSellerReturns, recordSellerRefund } from '../../../api/seller';
import { useCopy } from '../../../lib/copy';
import { formatMoney, timeAgo } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { SellerLayout } from '../SellerLayout';
import { sellerMessage } from '../../../lib/sellerError';

const REASON = {
  changed_mind: 'bo.ret.reason.changed_mind',
  defective: 'bo.ret.reason.defective',
  wrong_item: 'bo.ret.reason.wrong_item',
  not_as_described: 'bo.ret.reason.not_as_described',
};

const STATUS = {
  requested: 'bo.ret.status.requested',
  approved: 'bo.ret.status.approved',
  rejected: 'bo.ret.status.rejected',
  escalated: 'bo.ret.status.escalated',
  refund_recorded: 'bo.ret.status.refund_recorded',
  refunded: 'bo.ret.status.refunded',
};

const FILTERS = [
  { key: '' },
  { key: 'requested' },
  { key: 'approved' },
  { key: 'rejected' },
  { key: 'refund_recorded' },
];

/**
 * The seller's returns desk: the buyer asked to send something back, and the
 * seller holds both the goods and the cash, so the decision is theirs first.
 *
 * A refund is recorded here, never moved: the seller says what they handed
 * back and how, and an admin verifies it before it reaches the ledger.
 */
export function SellerReturnsScreen() {
  const t = useCopy();
  const [filter, setFilter] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [open, setOpen] = useState('');
  const [note, setNote] = useState('');
  const [refund, setRefund] = useState({ amount: '', method: 'cash', reference: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await loadSellerReturns(filter ? { status: filter } : {}));
    } catch (problem) {
      setError(problem);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row, decision) => {
    setBusy(row.id);
    try {
      const next = await decideSellerReturn(row.id, { decision, ...(note ? { note } : {}) });
      setRows((list) => list.map((item) => (item.id === next.id ? next : item)));
      setOpen('');
      setNote('');
    } catch (problem) {
      setError(problem);
    } finally {
      setBusy('');
    }
  };

  const saveRefund = async (row) => {
    setBusy(row.id);
    try {
      const next = await recordSellerRefund(row.id, {
        amount: Math.round(Number(refund.amount) * 100),
        method: refund.method,
        ...(refund.reference ? { reference: refund.reference } : {}),
      });
      setRows((list) => list.map((item) => (item.id === next.id ? next : item)));
      setOpen('');
      setRefund({ amount: '', method: 'cash', reference: '' });
    } catch (problem) {
      setError(problem);
    } finally {
      setBusy('');
    }
  };

  return (
    <SellerLayout
      current="returns"
      title={t('bo.ret.title')}
      subtitle={t('bo.ret.subtitle')}
      action={
        <Button type="button" size="sm" variant="outline" onClick={load}>
          {t('bo.ret.refresh')}
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((row) => (
          <Button
            key={row.key || 'all'}
            type="button"
            size="sm"
            variant={row.key === filter ? 'default' : 'outline'}
            onClick={() => setFilter(row.key)}
          >
            {row.key ? t(STATUS[row.key]) : t('bo.filter.all')}
          </Button>
        ))}
      </div>

      {error ? (
        <Panel>
          <Empty
            Icon={Undo2}
            title={t('bo.ret.loadFailed')}
            hint={sellerMessage(error, t, 'bo.ret.loadFailedHint')}
          />
        </Panel>
      ) : loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <Panel title={t('bo.ret.title')} hint={t('bo.ret.hint')}>
          <Empty Icon={Undo2} title={t('bo.ret.empty')} hint={t('bo.ret.emptyHint')} />
        </Panel>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Panel
              key={row.id}
              title={t('bo.ret.itemTitle', {
                number: row.sellerOrder?.number ?? row.order?.number ?? '—',
              })}
              hint={`${timeAgo(row.requestedAt)} · ${STATUS[row.status] ? t(STATUS[row.status]) : row.status}`}
            >
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-[11.5px] text-muted">{t('bo.ret.reason')}</dt>
                  <dd className="text-[13.5px] text-body">
                    {REASON[row.reason] ? t(REASON[row.reason]) : row.reason}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-muted">{t('bo.ret.reversePaid')}</dt>
                  <dd className="text-[13.5px] text-body">
                    {row.reverseShippingPaidBy === 'seller'
                      ? t('bo.ret.shop')
                      : t('bo.ret.customer')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-muted">{t('bo.ret.orderTotal')}</dt>
                  <dd className="font-latin text-[13.5px] font-semibold text-body">
                    {formatMoney(row.sellerOrder?.total)}
                  </dd>
                </div>
              </dl>

              {row.note ? (
                <p className="mt-2 text-[13px] leading-relaxed text-body">{row.note}</p>
              ) : null}

              {row.refund ? (
                <p className="mt-2 text-[12.5px] text-muted">
                  {t('bo.ret.refundRecorded', {
                    amount: formatMoney(row.refund.amount),
                    method: row.refund.method === 'cash' ? t('bo.ret.cash') : t('bo.ret.wallet'),
                  })}
                  {row.refund.reference ? ` · ${row.refund.reference}` : ''}
                  {row.refund.verifiedAt ? t('bo.ret.adminConfirmed') : t('bo.ret.adminPending')}
                </p>
              ) : null}

              {row.status === 'requested' ? (
                open === row.id ? (
                  <div className="mt-3 grid gap-2">
                    <input
                      className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder={t('bo.ret.decisionPlaceholder')}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy === row.id}
                        onClick={() => decide(row, 'approve')}
                      >
                        {t('bo.ret.approve')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy === row.id}
                        onClick={() => decide(row, 'reject')}
                      >
                        {t('bo.ret.refuse')}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen('')}>
                        {t('bo.ret.cancel')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <Button type="button" size="sm" onClick={() => setOpen(row.id)}>
                      {t('bo.ret.yourDecision')}
                    </Button>
                  </div>
                )
              ) : null}

              {row.status === 'approved' && !row.refund ? (
                open === row.id ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <input
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder={t('bo.ret.amountPlaceholder')}
                      inputMode="decimal"
                      value={refund.amount}
                      onChange={(event) =>
                        setRefund((row2) => ({ ...row2, amount: event.target.value }))
                      }
                    />
                    <select
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      value={refund.method}
                      onChange={(event) =>
                        setRefund((row2) => ({ ...row2, method: event.target.value }))
                      }
                    >
                      <option value="cash">{t('bo.ret.cash')}</option>
                      <option value="wallet">{t('bo.ret.wallet')}</option>
                    </select>
                    <input
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder={t('bo.ret.referencePlaceholder')}
                      value={refund.reference}
                      onChange={(event) =>
                        setRefund((row2) => ({ ...row2, reference: event.target.value }))
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === row.id || !Number(refund.amount)}
                      onClick={() => saveRefund(row)}
                    >
                      {t('bo.ret.record')}
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3">
                    <Button type="button" size="sm" onClick={() => setOpen(row.id)}>
                      {t('bo.ret.recordRefund')}
                    </Button>
                  </div>
                )
              ) : null}
            </Panel>
          ))}
        </div>
      )}
    </SellerLayout>
  );
}
