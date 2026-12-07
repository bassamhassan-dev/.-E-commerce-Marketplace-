import { Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { decideSellerReturn, loadSellerReturns, recordSellerRefund } from '../../../api/seller';
import { formatMoney, timeAgo } from '../../../lib/format';
import { Empty, Panel } from '../../backoffice/Panel';
import { Button } from '../../ui/button';
import { Skeleton } from '../../ui/skeleton';
import { SellerLayout } from '../SellerLayout';

const REASON = {
  changed_mind: 'غيّر رأيه',
  defective: 'فيه عيب',
  wrong_item: 'المنتج الغلط',
  not_as_described: 'مش زي الوصف',
};

const STATUS = {
  requested: 'مستني قرارك',
  approved: 'اتوافق',
  rejected: 'اترفض',
  escalated: 'اتحوّل للإدارة',
  refund_recorded: 'المبلغ اتسجل',
  refunded: 'اترجّع',
};

const FILTERS = [
  { key: '', label: 'الكل' },
  { key: 'requested', label: 'مستني قرارك' },
  { key: 'approved', label: 'اتوافق' },
  { key: 'rejected', label: 'اترفض' },
  { key: 'refund_recorded', label: 'المبلغ اتسجل' },
];

/**
 * The seller's returns desk: the buyer asked to send something back, and the
 * seller holds both the goods and the cash, so the decision is theirs first.
 *
 * A refund is recorded here, never moved: the seller says what they handed
 * back and how, and an admin verifies it before it reaches the ledger.
 */
export function SellerReturnsScreen() {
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
      title="المرتجعات"
      subtitle="الطلبات اللي العملاء عايزين يرجّعوها، وقرارك في كل واحدة. الفلوس بترجع من عندك وأنت اللي بتسجلها."
      action={
        <Button type="button" size="sm" variant="outline" onClick={load}>
          تحديث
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
            {row.label}
          </Button>
        ))}
      </div>

      {error ? (
        <Panel>
          <Empty Icon={Undo2} title="مش راضية تيجي" hint={error.message || 'جرّب تحديث تاني.'} />
        </Panel>
      ) : loading ? (
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <Panel title="المرتجعات" hint="قرارك في كل مرتجع، والفلوس بتتسجل بعد الموافقة">
          <Empty Icon={Undo2} title="مفيش مرتجعات" hint="مفيش عميل طلب يرجّع حاجة من متجرك." />
        </Panel>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <Panel
              key={row.id}
              title={`مرتجع على طلب ${row.sellerOrder?.number ?? row.order?.number ?? '—'}`}
              hint={`${timeAgo(row.requestedAt)} · ${STATUS[row.status] ?? row.status}`}
            >
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-[11.5px] text-muted">السبب</dt>
                  <dd className="text-[13.5px] text-body">{REASON[row.reason] ?? row.reason}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-muted">الشحن الراجع على</dt>
                  <dd className="text-[13.5px] text-body">
                    {row.reverseShippingPaidBy === 'seller' ? 'المتجر' : 'العميل'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-muted">إجمالي الطلب</dt>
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
                  المبلغ المسجل {formatMoney(row.refund.amount)} ·{' '}
                  {row.refund.method === 'cash' ? 'كاش' : 'محفظة'}
                  {row.refund.reference ? ` · ${row.refund.reference}` : ''}
                  {row.refund.verifiedAt ? ' · اتأكدت منه الإدارة' : ' · مستني تأكيد الإدارة'}
                </p>
              ) : null}

              {row.status === 'requested' ? (
                open === row.id ? (
                  <div className="mt-3 grid gap-2">
                    <input
                      className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder="سبب القرار (اختياري)"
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
                        وافق على الإرجاع
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy === row.id}
                        onClick={() => decide(row, 'reject')}
                      >
                        ارفض
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen('')}>
                        إلغاء
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <Button type="button" size="sm" onClick={() => setOpen(row.id)}>
                      قرارك في المرتجع
                    </Button>
                  </div>
                )
              ) : null}

              {row.status === 'approved' && !row.refund ? (
                open === row.id ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <input
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder="المبلغ بالجنيه"
                      inputMode="decimal"
                      value={refund.amount}
                      onChange={(event) => setRefund((row2) => ({ ...row2, amount: event.target.value }))}
                    />
                    <select
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      value={refund.method}
                      onChange={(event) => setRefund((row2) => ({ ...row2, method: event.target.value }))}
                    >
                      <option value="cash">كاش</option>
                      <option value="wallet">محفظة</option>
                    </select>
                    <input
                      className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-body"
                      placeholder="مرجع التحويل (اختياري)"
                      value={refund.reference}
                      onChange={(event) => setRefund((row2) => ({ ...row2, reference: event.target.value }))}
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy === row.id || !Number(refund.amount)}
                      onClick={() => saveRefund(row)}
                    >
                      سجّل المبلغ
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3">
                    <Button type="button" size="sm" onClick={() => setOpen(row.id)}>
                      سجّل المبلغ اللي رجع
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
