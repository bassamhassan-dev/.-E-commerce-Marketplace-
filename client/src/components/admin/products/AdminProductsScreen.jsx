import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';

import { hideProduct, listAdminProductsPage, restoreProduct } from '../../../api/admin';
import { useToast } from '../../../context/ToastContext';
import { adminMessage } from '../../../lib/adminError';
import { useCopy } from '../../../lib/copy';
import { moneyFromMinor, nameOf, toDigits } from '../../../lib/format';
import { navigate } from '../../../lib/router';
import { useConfirm } from '../../../stores/confirm';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { AdminLayout } from '../AdminLayout';
import { Chips } from '../fields';

const STATUSES = [
  { value: 'all', label: 'bo.ad.prod.all' },
  { value: 'published', label: 'bo.ad.prod.published' },
  { value: 'hidden', label: 'bo.ad.prod.hidden' },
  { value: 'draft', label: 'bo.ad.prod.draft' },
];

const STATUS_BADGE = {
  published: { kind: 'tint', label: 'bo.ad.prod.published' },
  hidden: { kind: 'gold', label: 'bo.ad.prod.hidden' },
  draft: { kind: 'muted', label: 'bo.ad.prod.draft' },
};

const stockOf = (product) =>
  (product.variants ?? [])
    .filter((variant) => variant.isActive !== false)
    .reduce((sum, variant) => sum + (variant.stock ?? 0), 0);

/**
 * The catalogue as the desk sees it.
 *
 * Every product, from every shop, with its stock, and the one power the desk
 * has over a listing: take it down, with a reason the shop will read, and put
 * it back. The stock itself belongs to the shop that holds the goods, so this
 * screen shows it and says where it is changed rather than pretending to a
 * button that is not there.
 *
 * `focusId` is how a stock-out notification lands here: the product it is about
 * is moved to the top and named, because a list sorted by nothing in particular
 * is not an answer to "which one ran out".
 */
export function AdminProductsScreen({ focusId = null }) {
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
    queryKey: ['admin-products', status, focusId],
    queryFn: async () => {
      const query = status === 'all' ? '' : `&status=${status}`;
      const page = await listAdminProductsPage(query);
      const rows = page.items;

      /* A notification names one product, and that product may sit on a later
         page of a catalogue this size. Reading on until it is found is what
         makes the landing land, rather than sorting a page it is not on. */
      if (!focusId || rows.some((row) => row.id === focusId))
        return { items: rows, meta: page.meta };

      for (const number of [2, 3]) {
        const next = (await listAdminProductsPage(`${query}&page=${number}`)).items;
        if (!next.length) break;
        rows.push(...next);
        if (rows.some((row) => row.id === focusId)) break;
      }

      return { items: rows, meta: page.meta };
    },
  });

  const rows = isPending ? null : (data && data.items) || [];
  /* The list is one page of the catalogue, so the count says both: "50 من 109"
     rather than "50", which reads as the shop's whole catalogue. */
  const total =
    data && data.meta && Number.isFinite(data.meta.total) ? data.meta.total : (rows || []).length;
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const ordered = focusId
    ? [...(rows ?? [])].sort((a, b) => (a.id === focusId ? -1 : b.id === focusId ? 1 : 0))
    : (rows ?? []);

  const replace = (updated) =>
    queryClient.setQueriesData({ queryKey: ['admin-products'] }, (current) =>
      current && Array.isArray(current.items)
        ? {
            ...current,
            items: current.items.map((row) =>
              row.id === updated.id ? { ...row, ...updated } : row,
            ),
          }
        : current,
    );

  async function takeDown(row) {
    const answer = await confirm({
      title: t('bo.ad.prod.hideTitle', { name: nameOf(row.name) }),
      body: t('bo.ad.prod.hideBody'),
      object: nameOf(row.name),
      objectLabel: t('bo.ad.prod.objectLabel'),
      noteLabel: t('bo.ad.prod.reason'),
      notePlaceholder: t('bo.ad.prod.reasonPlaceholder'),
      tone: 'danger',
      confirmLabel: t('bo.ad.prod.hide'),
    });
    if (!answer) return;

    const reason = (answer.note || '').trim();
    if (reason.length < 10) {
      toast.show(t('bo.ad.prod.reasonTooShort'));
      return;
    }

    setBusy(true);
    try {
      const updated = await hideProduct(row.id, reason);
      replace(updated);
      toast.show(t('bo.ad.prod.hiddenToast', { name: nameOf(row.name) }));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function putBack(row) {
    const ok = await confirm({
      title: t('bo.ad.prod.restoreTitle', { name: nameOf(row.name) }),
      body: t('bo.ad.prod.restoreBody'),
      object: nameOf(row.name),
      objectLabel: t('bo.ad.prod.objectLabel'),
      tone: 'gold',
      confirmLabel: t('bo.ad.prod.restore'),
    });
    if (!ok) return;

    setBusy(true);
    try {
      const updated = await restoreProduct(row.id);
      replace(updated);
      toast.show(t('bo.ad.prod.restoredToast', { name: nameOf(row.name) }));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminLayout
      current="products"
      title={t('bo.ad.prod.title')}
      subtitle={t('bo.ad.prod.subtitle')}
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Chips
          value={status}
          onChange={setStatus}
          options={STATUSES.map((row) => ({ ...row, label: t(row.label) }))}
          label={t('bo.ad.prod.state')}
        />
      </div>

      {/* Said before the list, so nobody goes looking for an edit that is not
          on this screen. */}
      <p className="mb-4 rounded-md border border-line bg-surface2 px-3.5 py-2.5 text-[12px] leading-[1.7] text-muted">
        {t('bo.ad.prod.stockLimit')}
      </p>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? (
        <p className="text-[13px] text-muted">{t('bo.ad.prod.loading')}</p>
      ) : null}

      {rows !== null && ordered.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">{t('bo.ad.prod.empty')}</p>
          <p className="mt-1.5 text-[12.5px] text-muted">{t('bo.ad.prod.emptyHint')}</p>
        </div>
      ) : null}

      {/* The count comes before the list, so a page with one row says so
          before the eye reaches the gap under it. */}
      {rows !== null ? (
        <p className="mb-3 text-[11.5px] text-muted">
          {t('bo.ad.prod.count', { shown: rows.length, total })}
        </p>
      ) : null}

      {ordered.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {ordered.map((row) => {
            const badge = STATUS_BADGE[row.status] ?? STATUS_BADGE.draft;
            const focused = row.id === focusId;
            const stock = stockOf(row);
            const out = stock <= 0;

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
                    {t('bo.ad.prod.focused')}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-start gap-3">
                  {row.images?.[0]?.url ? (
                    <img
                      src={row.images[0].url}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-sm border border-line object-cover"
                    />
                  ) : (
                    <span className="h-12 w-12 shrink-0 rounded-sm border border-line bg-surface2" />
                  )}

                  <div className="min-w-[180px] flex-1">
                    <p className="font-head text-[13.5px] font-extrabold text-body">
                      {nameOf(row.name)}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">{row.store?.name || ''}</p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {t('bo.ad.prod.price', { amount: moneyFromMinor(row.price?.from ?? 0) })}
                      {' · '}
                      {out
                        ? t('bo.ad.prod.outOfStock')
                        : t('bo.ad.prod.stock', { count: toDigits(stock) })}
                    </p>
                    {row.hiddenReason ? (
                      <p className="mt-1 text-[11.5px] text-muted">
                        {t('bo.ad.prod.hiddenBecause', { reason: row.hiddenReason })}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <Badge kind={badge.kind}>{t(badge.label)}</Badge>
                    {out ? <Badge kind="gold">{t('bo.ad.prod.outBadge')}</Badge> : null}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {row.status === 'hidden' ? (
                    <Button type="button" size="sm" disabled={busy} onClick={() => putBack(row)}>
                      {t('bo.ad.prod.restore')}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="quiet"
                      size="sm"
                      disabled={busy}
                      onClick={() => takeDown(row)}
                    >
                      {t('bo.ad.prod.hide')}
                    </Button>
                  )}

                  {row.slug ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/product/' + row.slug)}
                    >
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      {t('bo.ad.prod.open')}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </AdminLayout>
  );
}
