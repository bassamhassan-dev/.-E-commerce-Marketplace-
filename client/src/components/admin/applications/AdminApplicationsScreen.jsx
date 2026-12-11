import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  approveApplication,
  listApplicationsPage,
  rejectApplication,
  requestApplicationInfo,
} from '../../../api/admin';
import { useToast } from '../../../context/ToastContext';
import { adminMessage } from '../../../lib/adminError';
import { useCopy } from '../../../lib/copy';
import { fullDate } from '../../../lib/format';
import { useConfirm } from '../../../stores/confirm';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { AdminLayout } from '../AdminLayout';
import { Chips } from '../fields';

const STATUSES = [
  { value: 'all', label: 'bo.ad.apps.all' },
  { value: 'pending', label: 'bo.ad.apps.pending' },
  { value: 'more_information_required', label: 'bo.ad.apps.more' },
  { value: 'approved', label: 'bo.ad.apps.approved' },
  { value: 'rejected', label: 'bo.ad.apps.rejected' },
];

const STATUS_BADGE = {
  pending: { kind: 'gold', label: 'bo.ad.apps.pending' },
  more_information_required: { kind: 'tint', label: 'bo.ad.apps.more' },
  approved: { kind: 'tint', label: 'bo.ad.apps.approved' },
  rejected: { kind: 'muted', label: 'bo.ad.apps.rejected' },
};

/* A decision on a shop is a message to a person, so each one asks first and
   carries the words that person will read. */
const DECISIONS = {
  approve: { key: 'bo.ad.apps.approve', tone: 'gold' },
  reject: { key: 'bo.ad.apps.reject', tone: 'danger' },
  ask: { key: 'bo.ad.apps.ask', tone: 'gold' },
};

/**
 * The shop applications, and the three decisions the desk takes on one.
 *
 * A decided application stays on the list with its reason: a rejected shop that
 * vanished would leave the person who applied with no answer and the desk with
 * no record of having given one.
 *
 * `focusId` is how a notification lands here: the row it is about is moved to
 * the top and said out loud, so the desk is not left to guess which of twenty
 * rows the bell meant.
 */
export function AdminApplicationsScreen({ focusId = null }) {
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
    queryKey: ['admin-applications', status],
    queryFn: () => listApplicationsPage(status === 'all' ? '' : `&status=${status}`),
  });

  const rows = isPending ? null : (data && data.items) || [];
  /* The list is one page of what the filter matches, so the count says both:
     a page that is all of them reads "13 من 13", and a page that is not reads
     "50 من 213" instead of claiming the shop has 50 applications. */
  const total =
    data && data.meta && Number.isFinite(data.meta.total) ? data.meta.total : (rows || []).length;
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const ordered = focusId
    ? [...(rows ?? [])].sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0))
    : (rows ?? []);

  const replace = (updated) =>
    queryClient.setQueriesData({ queryKey: ['admin-applications'] }, (current) =>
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
    const label = t(DECISIONS[decision].key);
    const answer = await confirm({
      title: t('bo.ad.apps.askTitle', { store: row.storeName, decision: label }),
      body:
        decision === 'approve'
          ? t('bo.ad.apps.approveBody')
          : decision === 'reject'
            ? t('bo.ad.apps.rejectBody')
            : t('bo.ad.apps.askBody'),
      object: row.storeName,
      objectLabel: t('bo.ad.apps.objectLabel'),
      noteLabel: decision === 'reject' ? t('bo.ad.apps.reason') : t('bo.ad.apps.message'),
      notePlaceholder: t('bo.ad.apps.notePlaceholder'),
      tone: DECISIONS[decision].tone,
      confirmLabel: label,
    });
    if (!answer) return;

    const note = (answer.note || '').trim();
    if (decision !== 'approve' && note.length < 10) {
      toast.show(t('bo.ad.apps.noteTooShort'));
      return;
    }

    setBusy(true);
    try {
      const updated =
        decision === 'approve'
          ? await approveApplication(row.id)
          : decision === 'reject'
            ? await rejectApplication(row.id, note)
            : await requestApplicationInfo(row.id, note);
      replace(updated);
      toast.show(t('bo.ad.apps.done', { store: row.storeName, decision: label }));
      /* The rail's counters are the server's; this asks them to re-read now. */
      window.dispatchEvent(new Event('dokkan:notifications'));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      current="applications"
      title={t('bo.ad.apps.title')}
      subtitle={t('bo.ad.apps.subtitle')}
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Chips
          value={status}
          onChange={setStatus}
          options={STATUSES.map((row) => ({ ...row, label: t(row.label) }))}
          label={t('bo.ad.apps.state')}
        />
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? (
        <p className="text-[13px] text-muted">{t('bo.ad.apps.loading')}</p>
      ) : null}

      {rows !== null && ordered.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">{t('bo.ad.apps.empty')}</p>
          <p className="mt-1.5 text-[12.5px] text-muted">{t('bo.ad.apps.emptyHint')}</p>
        </div>
      ) : null}

      {/* The count comes before the list, so a page with one row says so
          before the eye reaches the gap under it. */}
      {rows !== null ? (
        <p className="mb-3 text-[11.5px] text-muted">
          {t('bo.ad.apps.count', { shown: rows.length, total })}
        </p>
      ) : null}

      {ordered.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {ordered.map((row) => {
            const badge = STATUS_BADGE[row.status] ?? STATUS_BADGE.pending;
            const focused = row.id === focusId;
            const open = row.status === 'pending' || row.status === 'more_information_required';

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
                    {t('bo.ad.apps.focused')}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-[180px] flex-1">
                    <p className="font-head text-[13.5px] font-extrabold text-body">
                      {row.storeName}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {row.seller?.name || t('bo.ad.apps.noName')}
                      {row.seller?.email ? ' · ' : ''}
                      <span dir="ltr">{row.seller?.email || ''}</span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted" dir="ltr">
                      {row.phone || ''}
                    </p>
                    {row.payoutMethod ? (
                      <p className="mt-1 text-[11.5px] text-muted">
                        {t('bo.ad.apps.payout', {
                          name: row.payoutMethod.accountName || '',
                          number:
                            row.payoutMethod.accountNumberMasked ||
                            row.payoutMethod.accountNumber ||
                            '',
                        })}
                      </p>
                    ) : null}
                    {row.decisionReason ? (
                      <p className="mt-1 text-[11.5px] text-muted">
                        {t('bo.ad.apps.decisionNote', { note: row.decisionReason })}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <Badge kind={badge.kind}>{t(badge.label)}</Badge>
                    <span className="text-[11px] text-muted">
                      {row.submittedAt ? fullDate(row.submittedAt) : ''}
                    </span>
                  </div>
                </div>

                <p className="mt-2 line-clamp-3 text-[12px] leading-[1.7] text-muted">
                  {row.storeDescription}
                </p>

                {open ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => decide(row, 'approve')}
                    >
                      {t('bo.ad.apps.approve')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => decide(row, 'ask')}
                    >
                      {t('bo.ad.apps.ask')}
                    </Button>
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={busy}
                      onClick={() => decide(row, 'reject')}
                    >
                      {t('bo.ad.apps.reject')}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-2 text-[11.5px] text-muted">
                    {row.status === 'approved'
                      ? t('bo.ad.apps.alreadyApproved')
                      : t('bo.ad.apps.alreadyRejected')}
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
