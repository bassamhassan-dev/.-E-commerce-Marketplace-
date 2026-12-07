import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';

import { listPromos, reorderPromos, setPromoActive } from '../../api/admin';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { useLanguage } from '../../stores/language';
import { adminMessage } from '../../lib/adminError';
import { stateBadge, windowLabel } from '../../lib/adminStatus';
import { navigate } from '../../lib/router';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, Toggle } from './fields';
import { SortableRows } from './SortableRows';

const PLACEMENTS = [
  { value: 'all', label: 'bo.ad.pl.all' },
  { value: 'rail', label: 'bo.ad.pl.rail' },
  { value: 'merch', label: 'bo.ad.pl.merch' },
];

const PLACEMENT_LABEL = { rail: 'bo.ad.pl.rail', merch: 'bo.ad.pl.merch' };

/**
 * The cards, in the order the storefront will paint them.
 *
 * The switched-off and out-of-window cards stay on this screen with a mark,
 * because an admin who cannot see what is off cannot switch it back on. The
 * storefront never sees them; that filtering is the server's job, not this
 * screen's.
 */
export function PromoScreen() {
  const t = useCopy();
  const lang = useLanguage((state) => state.lang);
  /* The list is the cache's. A write answers with the row it changed, so the
     screen patches that row in place instead of re-reading the whole list. */
  const queryClient = useQueryClient();
  const { data, error: loadProblem, isPending } = useQuery({
    queryKey: ['admin-promos'],
    queryFn: listPromos,
  });
  const rows = isPending ? null : data || [];
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const [placement, setPlacement] = useState('all');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(() => queryClient.invalidateQueries({ queryKey: ['admin-promos'] }), [queryClient]);

  const visible =
    rows === null
      ? []
      : placement === 'all'
        ? rows
        : rows.filter((row) => row.placement === placement);

  async function toggle(row) {
    if (row.isActive) {
      const ok = await confirm({
        title: t('bo.ad.pl.closeTitle'),
        body: t('bo.ad.pl.closeBody'),
        confirmLabel: t('bo.ad.pl.closeConfirm'),
        countdown: 3,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const updated = await setPromoActive(row.id, !row.isActive);
      queryClient.setQueryData(['admin-promos'], (current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      // The rail the shopper is looking at is the same fact.
      queryClient.invalidateQueries({ queryKey: ['promos'] });
      toast.show(updated.isActive ? t('bo.ad.pl.onToast') : t('bo.ad.pl.offToast'));
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function reorder(ids) {
    try {
      queryClient.setQueryData(['admin-promos'], await reorderPromos(ids));
      queryClient.invalidateQueries({ queryKey: ['promos'] });
    } catch (problem) {
      toast.show(adminMessage(problem));
      load();
    }
  }

  return (
    <AdminLayout
      current="promos"
      title={t('bo.ad.pl.title')}
      subtitle={t('bo.ad.pl.subtitle')}
      action={
        <Button type="button" size="sm" onClick={() => navigate('/admin/promos/new')}>
          <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          {t('bo.ad.pl.new')}
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Chips
          value={placement}
          onChange={setPlacement}
          options={PLACEMENTS.map((row) => ({ ...row, label: t(row.label) }))}
          label={t('bo.ad.pl.place')}
        />
        {placement !== 'all' ? (
          <p className="text-[11.5px] text-muted">
            {t('bo.ad.pl.orderNote')}
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? <p className="text-[13px] text-muted">{t('bo.ad.pl.loading')}</p> : null}

      {rows !== null && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">{t('bo.ad.pl.emptyTitle')}</p>
          <p className="mt-1.5 text-[12.5px] text-muted">
            {t('bo.ad.pl.emptyHint')}
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={() => navigate('/admin/promos/new')}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            {t('bo.ad.pl.new')}
          </Button>
        </div>
      ) : null}

      {visible.length > 0 ? (
        <SortableRows
          items={visible}
          onReorder={reorder}
          busy={busy || placement !== 'all'}
          renderRow={(row) => {
            const state = stateBadge(row);

            return (
              <div className="flex flex-wrap items-center gap-3">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-sm border border-line bg-surface2">
                  {row.image && row.image.url ? (
                    <img
                      src={row.image.url}
                      alt={row.image.alt || ''}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>

                <div className="min-w-[160px] flex-1">
                  <p className="font-head text-[13.5px] font-extrabold text-body">{nameOf(row.title)}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {nameOf(row.kicker)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge kind={state.tone}>{t(state.label)}</Badge>
                  <Badge kind="tint">{t(PLACEMENT_LABEL[row.placement])}</Badge>
                </div>

                <p className="text-[11.5px] text-muted">{windowLabel(row, t, lang)}</p>

                <div className="ms-auto flex items-center gap-2">
                  <Toggle
                    checked={row.isActive}
                    disabled={busy}
                    label={row.isActive ? t('bo.ad.pl.switchOff') : t('bo.ad.pl.switchOn')}
                    onChange={() => toggle(row)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/admin/promos/${row.id}`)}
                  >
                    {t('bo.ad.pl.edit')}
                  </Button>
                </div>
              </div>
            );
          }}
        />
      ) : null}
    </AdminLayout>
  );
}
