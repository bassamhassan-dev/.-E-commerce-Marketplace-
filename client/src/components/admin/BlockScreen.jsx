import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';

import { listBlocks, reorderBlocks, setBlockActive } from '../../api/admin';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { stateBadge, windowLabel } from '../../lib/adminStatus';
import { navigate } from '../../lib/router';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { BrandWindowPanel } from './BrandWindowPanel';
import { Toggle } from './fields';
import { ResolutionBadge } from './ResolutionBadge';
import { SortableRows } from './SortableRows';

/** The rule, in one line the admin can check against what he meant. */
export function ruleSummary(block) {
  if (block.source === 'curated') {
    return `${block.productIds.length} منتجات مختارة`;
  }

  const query = block.query || {};
  const bits = [query.categorySlug ? `قسم ${query.categorySlug}` : 'كل الأقسام'];

  if (query.storeSlug) bits.push(`متجر ${query.storeSlug}`);
  if (query.minDiscountPercent) bits.push(`خصم ${query.minDiscountPercent}%+`);
  if (query.limit) bits.push(`حتى ${query.limit} منتجات`);

  return bits.join(' · ');
}

/**
 * The shelves, each with the answer to "would this show anything?".
 *
 * The badge is the point of this screen. A shelf that resolves to nothing is
 * dropped by the storefront silently, so the only place the reason can be seen is
 * here, next to the shelf it belongs to.
 */
export function BlockScreen() {
  /* The list is the cache's. A write answers with the row it changed, so the
     screen patches that row in place instead of re-reading the whole list. */
  const queryClient = useQueryClient();
  const { data, error: loadProblem, isPending } = useQuery({
    queryKey: ['admin-blocks'],
    queryFn: listBlocks,
  });
  const rows = isPending ? null : data || [];
  const error = loadProblem ? adminMessage(loadProblem) : null;
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(() => queryClient.invalidateQueries({ queryKey: ['admin-blocks'] }), [queryClient]);

  async function toggle(row) {
    if (row.isActive) {
      const ok = await confirm({
        title: 'تقفل الرف؟',
        body: 'الرف هيختفي من المتجر على طول. تقدر تشغّله تاني في أي وقت.',
        confirmLabel: 'اقفل الرف',
        countdown: 3,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const updated = await setBlockActive(row.id, !row.isActive);
      queryClient.setQueryData(['admin-blocks'], (current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      // The shelves on the storefront are the same rows.
      queryClient.invalidateQueries({ queryKey: ['sections'] });
      toast.show(updated.isActive ? 'الرف اتشغّل' : 'الرف اتقفل، ومش هيظهر على المتجر');
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function reorder(ids) {
    try {
      queryClient.setQueryData(['admin-blocks'], await reorderBlocks(ids));
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    } catch (problem) {
      toast.show(adminMessage(problem));
      load();
    }
  }

  return (
    <AdminLayout
      current="blocks"
      title="أرفف العروض"
      subtitle="كل رف إما قاعدة بتتحسب لحظة العرض، أو قائمة منتجات مختارة. الترتيب هنا هو ترتيب الأرفف على المتجر."
      action={
        <Button type="button" size="sm" onClick={() => navigate('/admin/merch/blocks/new')}>
          <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          رف جديد
        </Button>
      }
    >
      {/* The one block on the homepage that is not a row: its place is fixed, so
          it is edited here rather than dragged around in the list below. */}
      <BrandWindowPanel />

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? <p className="text-[13px] text-muted">بنحمّل الأرفف…</p> : null}

      {rows !== null && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">مفيش أرفف لسه</p>
          <p className="mt-1.5 text-[12.5px] text-muted">
            الرف بيجمع منتجات تحت عنوان واحد، إما بقاعدة أو باختيار يدوي.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-4"
            onClick={() => navigate('/admin/merch/blocks/new')}
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            رف جديد
          </Button>
        </div>
      ) : null}

      {rows !== null && rows.length > 0 ? (
        <SortableRows
          items={rows}
          onReorder={reorder}
          busy={busy}
          renderRow={(row) => {
            const state = stateBadge(row);

            return (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[170px] flex-1">
                  <p className="font-head text-[13.5px] font-extrabold text-body">{row.title.ar}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">{ruleSummary(row)}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge kind={row.source === 'curated' ? 'link' : 'tint'}>
                    {row.source === 'curated' ? 'منتجات مختارة' : 'قاعدة'}
                  </Badge>
                  <Badge kind={state.tone}>{state.label}</Badge>
                </div>

                <div className="min-w-[190px]">
                  <ResolutionBadge resolution={row.resolution} verbose />
                </div>

                <p className="text-[11.5px] text-muted">{windowLabel(row)}</p>

                <div className="ms-auto flex items-center gap-2">
                  <Toggle
                    checked={row.isActive}
                    disabled={busy}
                    label={row.isActive ? 'اقفل الرف' : 'شغّل الرف'}
                    onChange={() => toggle(row)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/admin/merch/blocks/${row.id}`)}
                  >
                    تعديل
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
