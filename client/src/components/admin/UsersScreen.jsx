import { useCallback, useEffect, useState } from 'react';

import {
  changeUserRole,
  deleteUser,
  listUsers,
  reactivateUser,
  suspendUser,
} from '../../api/admin';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { toArabicDigits } from '../../lib/format';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, Field } from './fields';

const ROLES = [
  { value: 'customer', label: 'مشتري' },
  { value: 'seller', label: 'بائع' },
  { value: 'admin', label: 'مشرف' },
];

const ROLE_LABEL = Object.fromEntries(ROLES.map((role) => [role.value, role.label]));

const STATUSES = [
  { value: 'all', label: 'الكل' },
  { value: 'active', label: 'نشط' },
  { value: 'suspended', label: 'موقوف' },
  { value: 'deleted', label: 'محذوف' },
];

const MESSAGES = {
  SELF_TARGET_FORBIDDEN: 'مش مسموح تعمل ده على حسابك إنت',
  LAST_ADMIN: 'ده آخر مشرف في السوق، لازم يفضل مشرف',
  USER_HAS_OPEN_ORDERS: 'الحساب ده لسه عليه طلبات مفتوحة، أوقفه بدل ما تمسحه',
  ACCOUNT_DELETED: 'الحساب ده متمسوح خلاص',
};

const messageFor = (problem) => MESSAGES[problem?.code] ?? adminMessage(problem);

const STATUS_BADGE = {
  active: { kind: 'tint', label: 'نشط' },
  suspended: { kind: 'gold', label: 'موقوف' },
  deleted: { kind: 'muted', label: 'محذوف' },
};

/**
 * Every account in the shop, with the four decisions the admin can take on one.
 *
 * A suspended account stays on the list, marked: hiding it would leave an admin
 * with no way to bring it back. A deleted one stays too, because the orders and
 * the ledger still point at it.
 */
export function UsersScreen() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const toast = useToast();

  const load = useCallback(() => {
    setError(null);
    listUsers()
      .then(setRows)
      .catch((problem) => setError(adminMessage(problem)));
  }, []);

  useEffect(load, [load]);

  const replace = (updated) =>
    setRows((current) => current.map((row) => (row.id === updated.id ? updated : row)));

  const term = search.trim().toLowerCase();
  const visible = (rows ?? []).filter((row) => {
    if (status !== 'all' && row.status !== status) return false;
    if (!term) return true;

    return row.name.toLowerCase().includes(term) || row.email.toLowerCase().includes(term);
  });

  async function act(work, done) {
    setBusy(true);
    try {
      const updated = await work();
      replace(updated);
      toast.show(done);
    } catch (problem) {
      toast.show(messageFor(problem));
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  return (
    <AdminLayout
      current="users"
      title="الحسابات"
      subtitle="كل حساب في السوق: دوره وحالته. الإيقاف بيتمسح بيه دخوله ومتجره، والمسح بيسيب الطلبات زي ما هي."
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-[320px]">
          <Field
            id="search"
            label="بحث"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="اسم أو بريد"
          />
        </div>
        <Chips value={status} onChange={setStatus} options={STATUSES} label="الحالة" />
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? <p className="text-[13px] text-muted">بنحمّل الحسابات…</p> : null}

      {rows !== null && visible.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">مفيش حسابات بالفلتر ده</p>
          <p className="mt-1.5 text-[12.5px] text-muted">جرّب كلمة بحث تانية أو حالة تانية.</p>
        </div>
      ) : null}

      {visible.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {visible.map((row) => {
            const badge = STATUS_BADGE[row.status] ?? STATUS_BADGE.active;

            return (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-3.5 shadow-1"
              >
                <div className="min-w-[170px] flex-1">
                  <p className="font-head text-[13.5px] font-extrabold text-body">{row.name}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted" dir="ltr">
                    {row.email}
                  </p>
                  {row.suspensionReason ? (
                    <p className="mt-0.5 text-[11px] text-muted">سبب الإيقاف: {row.suspensionReason}</p>
                  ) : null}
                </div>

                <Badge kind={badge.kind}>{badge.label}</Badge>

                <label className="flex items-center gap-2 text-[11.5px] text-muted">
                  <span className="sr-only">دور {row.name}</span>
                  <select
                    className="h-[34px] rounded-sm border border-line bg-surface2 px-2 text-[12px] font-bold text-body"
                    value={row.role}
                    disabled={busy || row.status === 'deleted'}
                    onChange={(event) =>
                      act(
                        () => changeUserRole(row.id, event.target.value),
                        `الدور اتغيّر لـ ${ROLE_LABEL[event.target.value]}`,
                      )
                    }
                  >
                    {ROLES.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="ms-auto flex items-center gap-2">
                  {row.status === 'deleted' ? null : row.status === 'suspended' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => act(() => reactivateUser(row.id), 'الحساب رجع يشتغل')}
                    >
                      تفعيل
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => act(() => suspendUser(row.id), 'الحساب اتوقف')}
                    >
                      إيقاف
                    </Button>
                  )}

                  {confirming === row.id ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => act(() => deleteUser(row.id), 'الحساب اتمسح')}
                      >
                        تأكيد المسح
                      </Button>
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        onClick={() => setConfirming(null)}
                      >
                        إلغاء
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={busy || row.status === 'deleted'}
                      onClick={() => setConfirming(row.id)}
                    >
                      مسح
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {rows !== null ? (
        <p className="mt-3 text-[11.5px] text-muted">
          {toArabicDigits(rows.length)} حساب في آخر تحميل.
        </p>
      ) : null}
    </AdminLayout>
  );
}
