import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';

import { createCoupon, listCoupons, setCouponActive, updateCoupon } from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { useCopy } from '../../lib/copy';
import { useLanguage } from '../../stores/language';
import { formatCount, moneyFromMinor } from '../../lib/format';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, Field, Toggle } from './fields';

const TYPES = [
  { value: 'percentage', label: 'bo.ad.cp.typePercentage' },
  { value: 'fixed', label: 'bo.ad.cp.typeFixed' },
];

const EMPTY = {
  code: '',
  type: 'percentage',
  value: '',
  minOrderTotal: '',
  startsAt: '',
  expiresAt: '',
  usageLimit: '',
  perUserLimit: '1',
  active: true,
};

const MESSAGES = {
  COUPON_CODE_TAKEN: 'bo.ad.cp.codeTaken',
  COUPON_RULES: 'bo.ad.cp.rules',
  VALIDATION_ERROR: 'bo.ad.cp.validation',
};

const messageFor = (problem, t) =>
  MESSAGES[problem?.code] ? t(MESSAGES[problem.code]) : adminMessage(problem);

/** A date the admin reads, not the input's own format. */
function dayText(value, lang) {
  const date = new Date(value);

  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** An amount and its currency are one word to the eye, so they never split. */
const kept = (text) => text.replace(/ /g, '\u00A0');

function valueText(coupon) {
  return coupon.type === 'percentage'
    ? `${formatCount(coupon.value)}%`
    : kept(moneyFromMinor(coupon.value));
}

/**
 * What the code is doing right now. The switch and the window are two different
 * facts, and an admin should not have to read dates to see that a coupon is
 * finished or has not opened yet.
 */
function stateOf(coupon) {
  if (!coupon.active) return { label: 'bo.ad.cp.stopped', kind: 'muted' };

  const now = Date.now();
  if (now > new Date(coupon.expiresAt).getTime()) return { label: 'bo.ad.cp.expired', kind: 'muted' };
  if (now < new Date(coupon.startsAt).getTime()) return { label: 'bo.ad.cp.notStarted', kind: 'gold' };

  return { label: 'bo.ad.cp.live', kind: 'tint' };
}

function formFrom(coupon) {
  return {
    code: coupon.code,
    type: coupon.type,
    value:
      coupon.type === 'percentage'
        ? String(coupon.value)
        : String(Math.round(coupon.value / 100)),
    minOrderTotal: String(Math.round((coupon.minOrderTotal?.amount ?? 0) / 100)),
    startsAt: coupon.startsAt.slice(0, 10),
    expiresAt: coupon.expiresAt.slice(0, 10),
    usageLimit: coupon.usageLimit === null ? '' : String(coupon.usageLimit),
    perUserLimit: String(coupon.perUserLimit),
    active: coupon.active,
  };
}

/**
 * The discount codes, and the form that writes one.
 *
 * A switched-off code stays on the screen with its mark: an admin who cannot
 * see what is off cannot switch it back on. The shop never sees it.
 */
export function CouponScreen() {
  /* The list is the cache's. A write answers with the row it changed, so the
     screen patches that row in place instead of re-reading the whole list. */
  const t = useCopy();
  const lang = useLanguage((state) => state.lang);
  const queryClient = useQueryClient();
  const { data, error: loadProblem, isPending } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: listCoupons,
  });
  const rows = isPending ? null : data || [];
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();


  const set = (key) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [key]: value }));
    setProblems((current) => (current[key] ? { ...current, [key]: null } : current));
  };

  function startNew() {
    setEditing('new');
    setForm(EMPTY);
    setProblems({});
  }

  function startEdit(coupon) {
    setEditing(coupon.id);
    setForm(formFrom(coupon));
    setProblems({});
  }

  async function save() {
    /* The API needs both days, and it refuses a code that ends before it
       starts. Say that on the field instead of letting a missing date turn
       into a thrown error and a toast that says nothing useful. */
    const found = {};
    if (!form.code.trim()) found.code = t('bo.ad.cp.codeRequired');
    if (form.value === '' || Number(form.value) <= 0) found.value = t('bo.ad.cp.valueRequired');
    if (!form.startsAt) found.startsAt = t('bo.ad.cp.startRequired');
    if (!form.expiresAt) found.expiresAt = t('bo.ad.cp.endRequired');
    if (form.startsAt && form.expiresAt && form.expiresAt <= form.startsAt) {
      found.expiresAt = t('bo.ad.cp.endAfterStart');
    }
    setProblems(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        code: form.code.trim(),
        type: form.type,
        // A fixed discount is written in pounds and stored in piasters, like
        // every other amount in the app.
        value:
          form.type === 'percentage'
            ? Number(form.value)
            : Math.round(Number(form.value || 0) * 100),
        minOrderTotal: Math.round(Number(form.minOrderTotal || 0) * 100),
        startsAt: new Date(`${form.startsAt}T00:00:00`).toISOString(),
        expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString(),
        usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
        perUserLimit: Number(form.perUserLimit || 1),
        active: form.active,
      };

      const saved =
        editing === 'new'
          ? await createCoupon(payload)
          : await updateCoupon(editing, payload);

      queryClient.setQueryData(['admin-coupons'], (current) =>
        editing === 'new'
          ? [saved, ...(current || [])]
          : (current || []).map((row) => (row.id === saved.id ? saved : row)),
      );
      setEditing(null);
      setForm(EMPTY);
      toast.show(editing === 'new' ? t('bo.ad.cp.savedNew') : t('bo.ad.cp.savedEdit'));
    } catch (problem) {
      toast.show(messageFor(problem, t));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(row) {
    setBusy(true);
    try {
      const updated = await setCouponActive(row.id, !row.active);
      queryClient.setQueryData(['admin-coupons'], (current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.show(updated.active ? t('bo.ad.cp.turnedOn') : t('bo.ad.cp.turnedOff'));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      current="coupons"
      title={t('bo.ad.cp.title')}
      subtitle={t('bo.ad.cp.subtitle')}
      action={
        <Button type="button" size="sm" onClick={startNew}>
          <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          {t('bo.ad.cp.new')}
        </Button>
      }
    >
      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {editing ? (
        <section className="mb-5 rounded-md border border-line bg-surface p-4 shadow-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-head text-[14.5px] font-extrabold text-body">
              {editing === 'new' ? t('bo.ad.cp.new') : t('bo.ad.cp.editTitle', { code: form.code })}
            </h2>
            <button
              type="button"
              aria-label={t('bo.ad.cp.cancel')}
              className="rounded-sm p-1 text-muted hover:text-body"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY);
                setProblems({});
              }}
            >
              <X className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
            <Field
              id="code"
              label={t('bo.ad.cp.code')}
              value={form.code}
              onChange={set('code')}
              placeholder="SAVE10"
              error={problems.code}
              hint={t('bo.ad.cp.codeHint')}
            />

            <div>
              <p className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">{t('bo.ad.cp.type')}</p>
              <Chips
                value={form.type}
                onChange={(type) => setForm((current) => ({ ...current, type }))}
                options={TYPES}
                label={t('bo.ad.cp.typeLabel')}
              />
            </div>

            <Field
              id="value"
              label={form.type === 'percentage' ? t('bo.ad.cp.percentLabel') : t('bo.ad.cp.amountLabel')}
              value={form.value}
              onChange={set('value')}
              inputMode="decimal"
              error={problems.value}
              hint={form.type === 'percentage' ? t('bo.ad.cp.percentHint') : t('bo.ad.cp.amountHint')}
            />

            <Field
              id="minOrderTotal"
              label={t('bo.ad.cp.minOrder')}
              value={form.minOrderTotal}
              onChange={set('minOrderTotal')}
              inputMode="decimal"
              hint={t('bo.ad.cp.minOrderHint')}
            />

            <Field
              id="startsAt"
              label={t('bo.ad.cp.starts')}
              type="date"
              required
              value={form.startsAt}
              onChange={set('startsAt')}
              error={problems.startsAt}
            />
            <Field
              id="expiresAt"
              label={t('bo.ad.cp.ends')}
              type="date"
              required
              value={form.expiresAt}
              onChange={set('expiresAt')}
              error={problems.expiresAt}
            />

            <Field
              id="usageLimit"
              label={t('bo.ad.cp.usageLimit')}
              value={form.usageLimit}
              onChange={set('usageLimit')}
              inputMode="numeric"
              hint={t('bo.ad.cp.usageHint')}
            />

            <Field
              id="perUserLimit"
              label={t('bo.ad.cp.perUser')}
              value={form.perUserLimit}
              onChange={set('perUserLimit')}
              inputMode="numeric"
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Toggle
                checked={form.active}
                label={form.active ? t('bo.ad.cp.switchOff') : t('bo.ad.cp.switchOn')}
                onChange={() => setForm((current) => ({ ...current, active: !current.active }))}
              />
              <span className="text-[12px] text-muted">
                {form.active ? t('bo.ad.cp.live') : t('bo.ad.cp.stopped')}
              </span>
            </div>

            <Button type="button" size="sm" disabled={saving} onClick={save} aria-busy={saving || undefined}>
              {saving ? t('bo.ad.cp.saving') : t('bo.ad.cp.save')}
            </Button>
          </div>
        </section>
      ) : null}

      {rows === null && !error ? <p className="text-[13px] text-muted">{t('bo.ad.cp.loading')}</p> : null}

      {rows !== null && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">{t('bo.ad.cp.emptyTitle')}</p>
          <p className="mt-1.5 text-[12.5px] text-muted">
            {t('bo.ad.cp.emptyHint')}
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={startNew}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            {t('bo.ad.cp.new')}
          </Button>
        </div>
      ) : null}

      {rows !== null && rows.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-3.5 shadow-1"
            >
              <div className="min-w-[150px] flex-1">
                <p className="font-head text-[13.5px] font-extrabold text-body" dir="ltr">
                  {row.code}
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {t('bo.ad.cp.discount', { value: valueText(row) })}
                  {row.minOrderTotal?.amount
                    ? ` · ${kept(t('bo.ad.cp.minOrderLine', { amount: moneyFromMinor(row.minOrderTotal) }))}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge kind={stateOf(row).kind}>{t(stateOf(row).label)}</Badge>
                <Badge kind="muted">
                  {t('bo.ad.cp.used', { n: formatCount(row.usedCount) })}
                  {row.usageLimit === null ? '' : t('bo.ad.cp.usedOf', { n: formatCount(row.usageLimit) })}
                </Badge>
              </div>

              <p className="text-[11.5px] text-muted">
                {dayText(row.startsAt, lang)} — {dayText(row.expiresAt, lang)}
              </p>

              <div className="ms-auto flex items-center gap-2">
                <Toggle
                  checked={row.active}
                  disabled={busy}
                  label={row.active ? t('bo.ad.cp.switchOff') : t('bo.ad.cp.switchOn')}
                  onChange={() => toggle(row)}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => startEdit(row)}>
                  {t('bo.ad.cp.edit')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </AdminLayout>
  );
}
