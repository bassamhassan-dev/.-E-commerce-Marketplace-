import { Inbox, Star } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import {
  listAdminMessages,
  listAdminReviews,
  updateAdminMessage,
  updateAdminReview,
} from '../../../api/admin';
import { timeAgo, toDigits } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { AdminLayout } from '../AdminLayout';

const TABS = [
  { key: 'messages', label: 'الرسائل', hint: 'كل اللي الناس كتبته للموقع' },
  { key: 'suggestions', label: 'الاقتراحات', hint: 'الاقتراحات لوحدها' },
  { key: 'reviews', label: 'التقييمات', hint: 'تقييمات الطلبات، وإخفاء اللي مالوش لازمة' },
];

const TYPE_LABEL = {
  suggestion: 'اقتراح',
  complaint: 'شكوى',
  bug: 'مشكلة',
  other: 'كلام تاني',
};

const MESSAGE_STATUS = {
  new: 'جديد',
  read: 'اتقرا',
  resolved: 'اتحل',
};

/**
 * One desk for everything people say: what they write to the site, and what
 * buyers say about what arrived.
 *
 * A message moves through three states and keeps the note beside it. A review
 * is published the moment it is written, and hiding it is a decision with a
 * reason attached, never a delete, so the desk can put it back.
 */
export function AdminMessagesScreen() {
  const [tab, setTab] = useState('messages');
  const [messages, setMessages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState('');
  const [reasonFor, setReasonFor] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'reviews') {
        setReviews(await listAdminReviews({ limit: 50 }));
      } else {
        setMessages(
          await listAdminMessages({
            limit: 50,
            ...(tab === 'suggestions' ? { type: 'suggestion' } : {}),
          }),
        );
      }
    } catch (problem) {
      setError(problem);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const setMessageStatus = async (row, status) => {
    setBusy(row.id);
    try {
      const next = await updateAdminMessage(row.id, { status });
      setMessages((rows) => rows.map((item) => (item.id === next.id ? next : item)));
    } catch (problem) {
      setError(problem);
    } finally {
      setBusy('');
    }
  };

  const moderate = async (row, status) => {
    setBusy(row.id);
    try {
      const next = await updateAdminReview(row.id, {
        status,
        ...(status === 'hidden' ? { reason } : {}),
      });
      setReviews((rows) => rows.map((item) => (item.id === next.id ? next : item)));
      setReasonFor('');
      setReason('');
    } catch (problem) {
      setError(problem);
    } finally {
      setBusy('');
    }
  };

  const active = TABS.find((row) => row.key === tab);

  return (
    <AdminLayout
      current="messages"
      title="الرسائل والتقييمات"
      subtitle="كل اللي الناس بتقوله للموقع، في مكان واحد: الرسائل والاقتراحات وتقييمات الطلبات."
      action={
        <Button type="button" size="sm" variant="outline" onClick={load}>
          تحديث
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((row) => (
          <Button
            key={row.key}
            type="button"
            size="sm"
            variant={row.key === tab ? 'default' : 'outline'}
            onClick={() => setTab(row.key)}
          >
            {row.label}
          </Button>
        ))}
      </div>

      {error ? (
        <Panel>
          <Empty Icon={Inbox} title="مش راضية تيجي" hint={error.message || 'جرّب تحديث تاني.'} />
        </Panel>
      ) : loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : tab === 'reviews' ? (
        <ReviewsPanel
          rows={reviews}
          busy={busy}
          reason={reason}
          reasonFor={reasonFor}
          onReason={setReason}
          onOpenReason={(id) => {
            setReasonFor(id);
            setReason('');
          }}
          onModerate={moderate}
          hint={active?.hint}
        />
      ) : (
        <MessagesPanel rows={messages} busy={busy} onStatus={setMessageStatus} hint={active?.hint} />
      )}
    </AdminLayout>
  );
}

function MessagesPanel({ rows, busy, onStatus, hint }) {
  return (
    <Panel title="الرسائل" hint={hint}>
      {rows.length === 0 ? (
        <Empty Icon={Inbox} title="مفيش رسائل" hint="لسه محدش كتب حاجة للموقع." />
      ) : (
        <div className="grid gap-2">
          {rows.map((row) => (
            <article key={row.id} className="rounded-sm border border-line bg-surface2 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-link-tint px-2 py-0.5 text-[11px] font-bold text-gold-deep">
                    {TYPE_LABEL[row.type] ?? row.type}
                  </span>
                  <span className="text-[12.5px] font-bold text-body">{row.name || row.email}</span>
                  {row.name ? <span className="text-[11.5px] text-muted">{row.email}</span> : null}
                  <span className="text-[11.5px] text-muted">{timeAgo(row.createdAt)}</span>
                </div>
                <span className="text-[11.5px] text-muted">
                  {MESSAGE_STATUS[row.status] ?? row.status}
                </span>
              </div>

              <p className="mt-2 text-[13px] leading-relaxed text-body">{row.message}</p>

              {row.page ? (
                <p className="mt-1 font-latin text-[11.5px] text-muted">{row.page}</p>
              ) : null}

              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy === row.id || row.status !== 'new'}
                  onClick={() => onStatus(row, 'read')}
                >
                  اتقرا
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy === row.id || row.status === 'resolved'}
                  onClick={() => onStatus(row, 'resolved')}
                >
                  اتحل
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}

function ReviewsPanel({ rows, busy, reason, reasonFor, onReason, onOpenReason, onModerate, hint }) {
  return (
    <Panel title="التقييمات" hint={hint}>
      {rows.length === 0 ? (
        <Empty Icon={Star} title="مفيش تقييمات" hint="لسه محدش قيّم طلب." />
      ) : (
        <div className="grid gap-2">
          {rows.map((row) => (
            <article key={row.id} className="rounded-sm border border-line bg-surface2 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-0.5" aria-label={`${row.rating} من ٥`}>
                    {Array.from({ length: row.rating }, (_, index) => (
                      <Star
                        key={index}
                        className="h-3.5 w-3.5 text-gold"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span className="text-[12.5px] font-bold text-body">{row.author || 'عميل دكان'}</span>
                  <span className="font-latin text-[11.5px] text-muted">{row.orderNumber}</span>
                  <span className="text-[11.5px] text-muted">{timeAgo(row.createdAt)}</span>
                </div>
                <span className="text-[11.5px] text-muted">
                  {row.status === 'hidden' ? 'مخفي' : 'ظاهر'}
                </span>
              </div>

              {row.comment ? (
                <p className="mt-2 text-[13px] leading-relaxed text-body">{row.comment}</p>
              ) : (
                <p className="mt-2 text-[12.5px] text-muted">تقييم من غير كلام.</p>
              )}

              <p className="mt-1 text-[11.5px] text-muted">
                {row.storeNames?.length ? row.storeNames.join('، ') : '—'} ·{' '}
                {toDigits(row.itemsCount)} منتج
              </p>

              {row.status === 'hidden' ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {row.hiddenReason ? (
                    <span className="text-[11.5px] text-muted">
                      اتخفي لأن: {row.hiddenReason}
                    </span>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    disabled={busy === row.id}
                    onClick={() => onModerate(row, 'published')}
                  >
                    رجّعه
                  </Button>
                </div>
              ) : reasonFor === row.id ? (
                <div className="mt-2 grid gap-2">
                  <input
                    className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                    placeholder="اكتب سبب الإخفاء"
                    value={reason}
                    onChange={(event) => onReason(event.target.value)}
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === row.id || reason.trim().length < 3}
                      onClick={() => onModerate(row, 'hidden')}
                    >
                      احفظ الإخفاء
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => onOpenReason('')}>
                      إلغاء
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => onOpenReason(row.id)}>
                    اخفِ التقييم
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </Panel>
  );
}
