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
import { useConfirm } from '../../stores/confirm';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { useCopy } from '../../lib/copy';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, Field } from './fields';

const ROLES = [
  { value: 'customer', label: 'bo.ad.users.roleCustomer' },
  { value: 'seller', label: 'bo.ad.users.roleSeller' },
  { value: 'admin', label: 'bo.ad.users.roleAdmin' },
];

const ROLE_LABEL = Object.fromEntries(ROLES.map((role) => [role.value, role.label]));

const STATUSES = [
  { value: 'all', label: 'bo.ad.users.all' },
  { value: 'active', label: 'bo.ad.users.active' },
  { value: 'suspended', label: 'bo.ad.users.suspended' },
  { value: 'deleted', label: 'bo.ad.users.deleted' },
];

const MESSAGES = {
  SELF_TARGET_FORBIDDEN: 'bo.ad.users.selfForbidden',
  LAST_ADMIN: 'bo.ad.users.lastAdmin',
  USER_HAS_OPEN_ORDERS: 'bo.ad.users.openOrders',
  ACCOUNT_DELETED: 'bo.ad.users.deletedAlready',
};

const messageFor = (problem, t) =>
  MESSAGES[problem?.code] ? t(MESSAGES[problem.code]) : adminMessage(problem);

const STATUS_BADGE = {
  active: { kind: 'tint', label: 'bo.ad.users.active' },
  suspended: { kind: 'gold', label: 'bo.ad.users.suspended' },
  deleted: { kind: 'muted', label: 'bo.ad.users.deleted' },
};

/**
 * Every account in the shop, with the four decisions the admin can take on one.
 *
 * A suspended account stays on the list, marked: hiding it would leave an admin
 * with no way to bring it back. A deleted one stays too, because the orders and
 * the ledger still point at it.
 */
export function UsersScreen() {
  const t = useCopy();
  /* The list is the cache's. A write answers with the row it changed, so the
     screen patches that row in place instead of re-reading the whole list. */
  const queryClient = useQueryClient();
  const {
    data,
    error: loadProblem,
    isPending,
  } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => listUsers(),
  });
  const rows = isPending ? null : data || [];
  const error = loadProblem ? adminMessage(loadProblem) : null;

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState(false);
  const [suspending, setSuspending] = useState(null);
  const [reason, setReason] = useState('');
  const toast = useToast();
  const confirm = useConfirm();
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
    setSuspending(row.id);
    setReason('');
  }

  /* Deleting an account is the one action here nobody can undo, so it asks with
     the account named and the email typed back before the button works. */
  async function askDelete(row) {
    const ok = await confirm({
      title: t('bo.ad.users.deleteAskTitle', { name: row.name }),
      body: t('bo.ad.users.deleteAskBody'),
      object: row.email,
      objectLabel: t('bo.ad.users.deleteObject'),
      consequences: [t('bo.ad.users.deleteLost1'), t('bo.ad.users.deleteLost2')],
      requireText: row.email,
      tone: 'danger',
      confirmLabel: t('bo.ad.users.deleteConfirm'),
    });
    if (!ok) return;
    await act(() => deleteUser(row.id), t('bo.ad.users.deletedToast'));
  }

  /* A role change moves the line on what someone can see and do, so it asks
     with the person and the new role named before it goes. */
  async function askRole(row, role) {
    if (role === row.role) return;
    const ok = await confirm({
      title: t('bo.ad.users.roleAskTitle', { name: row.name }),
      body: t('bo.ad.users.roleAskBody', { role: t(ROLE_LABEL[role]) }),
      object: row.email,
      objectLabel: t('bo.ad.users.deleteObject'),
      tone: role === 'admin' ? 'danger' : 'gold',
      confirmLabel: t('bo.ad.users.roleConfirm'),
    });
    if (!ok) return;
    await act(
      () => changeUserRole(row.id, role),
      t('bo.ad.users.roleChanged', { role: t(ROLE_LABEL[role]) }),
    );
  }

  async function act(work, done) {
    setBusy(true);
    try {
      const updated = await work();
      replace(updated);
      toast.show(done);
    } catch (problem) {
      toast.show(messageFor(problem, t));
    } finally {
      setBusy(false);
      setSuspending(null);
      setReason('');
    }
  }

  return (
    <AdminLayout
      current="users"
      title={t('bo.ad.users.title')}
      subtitle={t('bo.ad.users.subtitle')}
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-[320px]">
          <Field
            id="search"
            label={t('bo.ad.users.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('bo.ad.users.searchPlaceholder')}
          />
        </div>
        <Chips
          value={status}
          onChange={setStatus}
          options={STATUSES.map((row) => ({ ...row, label: t(row.label) }))}
          label={t('bo.ad.users.state')}
        />
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? (
        <p className="text-[13px] text-muted">{t('bo.ad.users.loading')}</p>
      ) : null}

      {rows !== null && visible.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">
            {t('bo.ad.users.emptyTitle')}
          </p>
          <p className="mt-1.5 text-[12.5px] text-muted">{t('bo.ad.users.emptyHint')}</p>
        </div>
      ) : null}

      {suspending ? (
        <section className="mb-3 rounded-md border border-line bg-surface2 p-3.5">
          <p className="font-head text-[13px] font-extrabold text-body">
            {t('bo.ad.users.suspendTitle', {
              name: rows.find((row) => row.id === suspending)?.name,
            })}
          </p>
          <p className="mt-1 text-[11.5px] text-muted">{t('bo.ad.users.suspendBody')}</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field
              id="reason"
              className="min-w-[220px] flex-1"
              label={t('bo.ad.users.reason')}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('bo.ad.users.optional')}
            />
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() =>
                act(
                  () => suspendUser(suspending, reason.trim() || undefined),
                  t('bo.ad.users.suspendedToast'),
                )
              }
            >
              {t('bo.ad.users.confirmSuspend')}
            </Button>
            <Button type="button" variant="quiet" size="sm" onClick={() => setSuspending(null)}>
              {t('bo.ad.users.cancel')}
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
                    <p className="mt-0.5 text-[11px] text-muted">
                      {t('bo.ad.users.reasonShown', { reason: row.suspensionReason })}
                    </p>
                  ) : null}
                </div>

                <Badge kind={badge.kind}>{t(badge.label)}</Badge>

                <label className="flex items-center gap-2 text-[11.5px] text-muted">
                  <span className="sr-only">{t('bo.ad.users.roleAria', { name: row.name })}</span>
                  <select
                    className="h-[34px] rounded-sm border border-line bg-surface2 px-2 text-[12px] font-bold text-body"
                    value={row.role}
                    disabled={busy || row.status === 'deleted' || row.id === me?.id}
                    onChange={(event) => askRole(row, event.target.value)}
                  >
                    {ROLES.map((role) => (
                      <option key={role.value} value={role.value}>
                        {t(role.label)}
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
                      onClick={() =>
                        act(() => reactivateUser(row.id), t('bo.ad.users.reactivatedToast'))
                      }
                    >
                      {t('bo.ad.users.activate')}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy || row.id === me?.id}
                      onClick={() => askSuspend(row)}
                    >
                      {t('bo.ad.users.suspend')}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="quiet"
                    size="sm"
                    disabled={busy || row.status === 'deleted' || row.id === me?.id}
                    onClick={() => askDelete(row)}
                  >
                    {t('bo.ad.users.delete')}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      {rows !== null ? (
        <p className="mt-3 text-[11.5px] text-muted">
          {t('bo.ad.users.count', { count: rows.length })}
        </p>
      ) : null}
    </AdminLayout>
  );
}
