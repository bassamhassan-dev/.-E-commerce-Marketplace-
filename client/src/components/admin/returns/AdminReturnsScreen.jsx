import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { decideReturnAsAdmin, listAdminReturnsPage, verifyReturnRefund } from '../../../api/admin';
import { useToast } from '../../../context/ToastContext';
import { adminMessage } from '../../../lib/adminError';
import { useCopy } from '../../../lib/copy';
import { fullDate, moneyFromMinor } from '../../../lib/format';
import { useConfirm } from '../../../stores/confirm';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { AdminLayout } from '../AdminLayout';
import { Chips } from '../fields';

const STATUSES = [
  { value: 'all', label: 'bo.ad.ret.all' },
  { value: 'escalated', label: 'bo.ad.ret.escalated' },
  { value: 'refund_recorded', label: 'bo.ad.ret.refundRecorded' },
  { value: 'approved', label: 'bo.ad.ret.approved' },
  { value: 'rejected', label: 'bo.ad.ret.rejected' },
  { value: 'refunded', label: 'bo.ad.ret.refunded' },
];

const STATUS_BADGE = {
  requested: { kind: 'gold', label: 'bo.ad.ret.requested' },
  approved: { kind: 'tint', label: 'bo.ad.ret.approved' },
  rejected: { kind: 'muted', label: 'bo.ad.ret.rejected' },
  escalated: { kind: 'gold', label: 'bo.ad.ret.escalated' },
  refund_recorded: { kind: 'tint', label: 'bo.ad.ret.refundRecorded' },
  refunded: { kind: 'tint', label: 'bo.ad.ret.refunded' },
};

const REASON = {
  changed_mind: 'bo.ad.ret.reasonChangedMind',
  defective: 'bo.ad.ret.reasonDefective',
  wrong_item: 'bo.ad.ret.reasonWrongItem',
  not_as_described: 'bo.ad.ret.reasonNotAsDescribed',
};

/**
 * The returns the desk is the last word on.
 *
 * The shop decides first, because it holds the goods and the cash. Two states
 * reach this screen and nothing else does: an appeal after the shop said no,
 * and a refund the shop recorded that an admin has to verify before it is
 * posted. A return the shop is still working through is listed so the desk can
 * see it, with the state said in words and no button, because pressing one
 * would be the desk deciding something that is not its turn yet.
 */
export function AdminReturnsScreen({ focusId = null }) {
  const t = useCopy();
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState(false);

  const {
    data,
    error: loadProblem,
    isPending,
  } = useQuery({
    queryKey: ['admin-returns', status],
    queryFn: () => listAdminReturnsPage(status === 'all' ? '' : `&status=${status}`),
  });

  const rows = isPending ? null : (data && data.items) || [];
  /* The list is one page of what the filter matches, so the count says both:
     a page that is all of them reads "0 من 0", and a page that is not reads
     "50 من 213" instead of claiming there are 50 returns. */
  const total =
    data && data.meta && Number.isFinite(data.meta.total) ? data.meta.total : (rows || []).length;
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const ordered = focusId
    ? [...(rows ?? [])].sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0))
    : (rows ?? []);

  const replace = (updated) =>
    queryClient.setQueriesData({ queryKey: ['admin-returns'] }, (current) =>
      current && Array.isArray(current.items)
        ? {
            ...current,
            items: current.items.map((row) =>
              row.id === updated.id ? { ...row, ...updated } : row,
            ),
          }
        : current,
    );

  async function decide(row, decision) {
    const label = decision === 'approve' ? t('bo.ad.ret.approve') : t('bo.ad.ret.reject');
    const answer = await confirm({
      title: t('bo.ad.ret.decideTitle', { order: row.sellerOrder?.number || '', decision: label }),
      body: decision === 'approve' ? t('bo.ad.ret.approveBody') : t('bo.ad.ret.rejectBody'),
      object: row.sellerOrder?.number || row.id,
      objectLabel: t('bo.ad.ret.objectLabel'),
      noteLabel: t('bo.ad.ret.note'),
      notePlaceholder: t('bo.ad.ret.notePlaceholder'),
      tone: decision === 'approve' ? 'gold' : 'danger',
      confirmLabel: label,
    });
    if (!answer) return;

    setBusy(true);
    try {
      const updated = await decideReturnAsAdmin(row.id, decision, answer.note || undefined);
      replace(updated);
      toast.show(t('bo.ad.ret.decidedToast', { decision: label }));
      window.dispatchEvent(new Event('dokkan:notifications'));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function verify(row, approved) {
    const label = approved ? t('bo.ad.ret.verifyYes') : t('bo.ad.ret.verifyNo');
    const answer = await confirm({
      title: t('bo.ad.ret.verifyTitle', { order: row.sellerOrder?.number || '' }),
      body: approved ? t('bo.ad.ret.verifyYesBody') : t('bo.ad.ret.verifyNoBody'),
      object: row.refund?.amount ? moneyFromMinor(row.refund.amount) : row.sellerOrder?.number,
      objectLabel: t('bo.ad.ret.objectLabel'),
      noteLabel: t('bo.ad.ret.note'),
      notePlaceholder: t('bo.ad.ret.notePlaceholder'),
      tone: approved ? 'gold' : 'danger',
      confirmLabel: label,
    });
    if (!answer) return;

    setBusy(true);
    try {
      const updated = await verifyReturnRefund(row.id, approved, answer.note || undefined);
      replace(updated);
      toast.show(t('bo.ad.ret.verifiedToast', { decision: label }));
      window.dispatchEvent(new Event('dokkan:notifications'));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout current="returns" title={t('bo.ad.ret.title')} subtitle={t('bo.ad.ret.subtitle')}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Chips
          value={status}
          onChange={setStatus}
          options={STATUSES.map((row) => ({ ...row, label: t(row.label) }))}
          label={t('bo.ad.ret.state')}
        />
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? (
        <p className="text-[13px] text-muted">{t('bo.ad.ret.loading')}</p>
      ) : null}

      {rows !== null && ordered.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">{t('bo.ad.ret.empty')}</p>
          <p className="mt-1.5 text-[12.5px] text-muted">{t('bo.ad.ret.emptyHint')}</p>
        </div>
      ) : null}

      {/* The count comes before the list, so a page with one row says so
          before the eye reaches the gap under it. */}
      {rows !== null ? (
        <p className="mb-3 text-[11.5px] text-muted">
          {t('bo.ad.ret.count', { shown: rows.length, total })}
        </p>
      ) : null}

      {ordered.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {ordered.map((row) => {
            const badge = STATUS_BADGE[row.status] ?? STATUS_BADGE.requested;
            const focused = row.id === focusId;
            const waitingOnDesk = row.status === 'escalated';
            const refundToVerify = row.status === 'refund_recorded';

            return (
              <li
                key={row.id}
                className={
                  focused
                    ? 'rounded-md border-2 border-gold bg-surface p-3.5 shadow-2'
                    : 'rounded-md border border-line bg-surface p-3.5 shadow-1'
                }
              >
                {focused ? (
                  <p className="mb-2 font-head text-[11.5px] font-extrabold text-gold-text">
                    {t('bo.ad.ret.focused')}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="font-head text-[13.5px] font-extrabold text-body">
                      {t('bo.ad.ret.orderLine', {
                        order: row.sellerOrder?.number || row.order?.number || '',
                      })}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {row.store?.name || ''}
                      {row.reason ? ` · ${t(REASON[row.reason] || 'bo.ad.ret.reasonOther')}` : ''}
                    </p>
                    {row.sellerOrder?.total ? (
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {t('bo.ad.ret.total', { amount: moneyFromMinor(row.sellerOrder.total) })}
                        {row.refund?.amount
                          ? ` · ${t('bo.ad.ret.refundAmount', {
                              amount: moneyFromMinor(row.refund.amount),
                            })}`
                          : ''}
                      </p>
                    ) : null}
                    {row.note ? (
                      <p className="mt-1 text-[11.5px] text-muted">
                        {t('bo.ad.ret.buyerNote', { note: row.note })}
                      </p>
                    ) : null}
                    {row.refund?.reference ? (
                      <p className="mt-1 text-[11.5px] text-muted" dir="ltr">
                        {row.refund.reference}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <Badge kind={badge.kind}>{t(badge.label)}</Badge>
                    <span className="text-[11px] text-muted">
                      {row.requestedAt ? fullDate(row.requestedAt) : ''}
                    </span>
                  </div>
                </div>

                {waitingOnDesk ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => decide(row, 'approve')}
                    >
                      {t('bo.ad.ret.approve')}
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={busy}
                      onClick={() => decide(row, 'reject')}
                    >
                      {t('bo.ad.ret.reject')}
                    </Button>
                  </div>
                ) : refundToVerify ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => verify(row, true)}
                    >
                      {t('bo.ad.ret.verifyYes')}
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={busy}
                      onClick={() => verify(row, false)}
                    >
                      {t('bo.ad.ret.verifyNo')}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-2 text-[11.5px] text-muted">
                    {row.status === 'requested'
                      ? t('bo.ad.ret.waitingShop')
                      : row.status === 'refunded'
                        ? t('bo.ad.ret.closed')
                        : t('bo.ad.ret.notYourTurn')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </AdminLayout>
  );
}
