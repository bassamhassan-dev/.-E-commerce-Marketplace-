import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import {
  changeUserRole,
  deleteUser,
  listUsers,
  reactivateUser,
  suspendUser,
} from '../../api/admin';
import { useAuth } from '../../context/AuthContext';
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
  ACCOUNT_DELETED: 'الحساب ده اتمسح خلاص',
};

const messageFor = (problem) => MESSAGES[problem?.code] ?? adminMessage(problem);

/** Arabic counts three to ten with a plural, and eleven up with the singular. */
function accountsText(count) {
  if (count === 1) return 'حساب واحد في آخر تحميل.';
  if (count === 2) return 'حسابان في آخر تحميل.';
  if (count >= 3 && count <= 10) return `${toArabicDigits(count)} حسابات في آخر تحميل.`;

  return `${toArabicDigits(count)} حسابًا في آخر تحميل.`;
}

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
  /* The list is the cache's. A write answers with the row it changed, so the
     screen patches that row in place instead of re-reading the whole list. */
  const queryClient = useQueryClient();
  const { data, error: loadProblem, isPending } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => listUsers(),
  });
  const rows = isPending ? null : data || [];
  const error = loadProblem ? adminMessage(loadProblem) : null;

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [suspending, setSuspending] = useState(null);
  const [reason, setReason] = useState('');
  const toast = useToast();
  // The signed-in admin's own row offers nothing the server will refuse.
  const { user: me } = useAuth();


  const replace = (updated) =>
    queryClient.setQueryData(['admin-users'], (current) =>
      current.map((row) => (row.id === updated.id ? updated : row)),
    );

  const term = search.trim().toLowerCase();
  const visible = (rows ?? []).filter((row) => {
    if (status !== 'all' && row.status !== status) return false;
    if (!term) return true;

    return row.name.toLowerCase().includes(term) || row.email.toLowerCase().includes(term);
  });

  function askSuspend(row) {
    setConfirming(null);
    setSuspending(row.id);
    setReason('');
  }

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
      setSuspending(null);
      setReason('');
    }
  }

  return (
    <AdminLayout
      current="users"
      title="الحسابات"
      subtitle="كل حساب في السوق: دوره وحالته. الإيقاف بيمنعه من الدخول ومتجره بيقف، والمسح بيسيب الطلبات زي ما هي."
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

      {suspending ? (
        <section className="mb-3 rounded-md border border-line bg-surface2 p-3.5">
          <p className="font-head text-[13px] font-extrabold text-body">
            إيقاف {rows.find((row) => row.id === suspending)?.name}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            هيتمنع من الدخول، ومتجره هيقف لحد ما ترجّعه. السبب اختياري وبيظهر في القائمة.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field
              id="reason"
              className="min-w-[220px] flex-1"
              label="سبب الإيقاف"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="اختياري"
            />
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() =>
                act(() => suspendUser(suspending, reason.trim() || undefined), 'الحساب اتوقف')
              }
            >
              تأكيد الإيقاف
            </Button>
            <Button type="button" variant="quiet" size="sm" onClick={() => setSuspending(null)}>
              إلغاء
            </Button>
          </div>
        </section>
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
                  <p className="mt-0.5 break-all text-[11.5px] text-muted" dir="ltr">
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
                    disabled={busy || row.status === 'deleted' || row.id === me?.id}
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
                      disabled={busy || row.id === me?.id}
                      onClick={() => act(() => reactivateUser(row.id), 'الحساب رجع يشتغل')}
                    >
                      تفعيل
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || row.id === me?.id}
                      onClick={() => askSuspend(row)}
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
                      disabled={busy || row.status === 'deleted' || row.id === me?.id}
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
        <p className="mt-3 text-[11.5px] text-muted">{accountsText(rows.length)}</p>
      ) : null}
    </AdminLayout>
  );
}
