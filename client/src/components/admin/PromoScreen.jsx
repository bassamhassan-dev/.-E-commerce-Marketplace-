import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';

import { listPromos, reorderPromos, setPromoActive } from '../../api/admin';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { stateBadge, windowLabel } from '../../lib/adminStatus';
import { navigate } from '../../lib/router';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { AdminLayout } from './AdminLayout';
import { Chips, Toggle } from './fields';
import { SortableRows } from './SortableRows';

const PLACEMENTS = [
  { value: 'all', label: 'الكل' },
  { value: 'rail', label: 'الشريط' },
  { value: 'merch', label: 'مكان العروض' },
];

const PLACEMENT_LABEL = { rail: 'الشريط', merch: 'مكان العروض' };

/**
 * The cards, in the order the storefront will paint them.
 *
 * The switched-off and out-of-window cards stay on this screen with a mark,
 * because an admin who cannot see what is off cannot switch it back on. The
 * storefront never sees them; that filtering is the server's job, not this
 * screen's.
 */
export function PromoScreen() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [placement, setPlacement] = useState('all');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(() => {
    setError(null);
    listPromos()
      .then(setRows)
      .catch((problem) => setError(adminMessage(problem)));
  }, []);

  useEffect(load, [load]);

  const visible =
    rows === null
      ? []
      : placement === 'all'
        ? rows
        : rows.filter((row) => row.placement === placement);

  async function toggle(row) {
    if (row.isActive) {
      const ok = await confirm({
        title: 'تقفل الكارت؟',
        body: 'الكارت هيختفي من المتجر على طول. تقدر تشغّله تاني في أي وقت.',
        confirmLabel: 'اقفل الكارت',
        countdown: 3,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const updated = await setPromoActive(row.id, !row.isActive);
      setRows((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.show(updated.isActive ? 'الكارت اتشغّل' : 'الكارت اتقفل، ومش هيظهر على المتجر');
    } catch (problem) {
      toast.show(adminMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function reorder(ids) {
    try {
      setRows(await reorderPromos(ids));
    } catch (problem) {
      toast.show(adminMessage(problem));
      load();
    }
  }

  return (
    <AdminLayout
      current="promos"
      title="كروت العروض"
      subtitle="الكروت اللي بتظهر في الشريط وفي مكان العروض. الترتيب هنا هو الترتيب على المتجر."
      action={
        <Button type="button" size="sm" onClick={() => navigate('/admin/promos/new')}>
          <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
          كارت جديد
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Chips value={placement} onChange={setPlacement} options={PLACEMENTS} label="المكان" />
        {placement !== 'all' ? (
          <p className="text-[11.5px] text-muted">
            الترتيب بيتغيّر من «الكل»، عشان ترتيب الشريط ومكان العروض بيتبني على نفس القائمة.
          </p>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-md border border-danger/40 bg-danger-tint p-4 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}

      {rows === null && !error ? <p className="text-[13px] text-muted">بنحمّل الكروت…</p> : null}

      {rows !== null && rows.length === 0 ? (
        <div className="rounded-md border border-line bg-surface p-8 text-center shadow-1">
          <p className="font-head text-[15px] font-extrabold text-body">مفيش كروت لسه</p>
          <p className="mt-1.5 text-[12.5px] text-muted">
            أول كارت بيبدأ من هنا، وبعد كده الشريط في الصفحة الرئيسية بيبقى فيه حاجة.
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={() => navigate('/admin/promos/new')}>
            <Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
            كارت جديد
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
                  <p className="font-head text-[13.5px] font-extrabold text-body">{row.title.ar}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {row.kicker.ar}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge kind={state.tone}>{state.label}</Badge>
                  <Badge kind="tint">{PLACEMENT_LABEL[row.placement]}</Badge>
                </div>

                <p className="text-[11.5px] text-muted">{windowLabel(row)}</p>

                <div className="ms-auto flex items-center gap-2">
                  <Toggle
                    checked={row.isActive}
                    disabled={busy}
                    label={row.isActive ? 'اقفل الكارت' : 'شغّل الكارت'}
                    onChange={() => toggle(row)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/admin/promos/${row.id}`)}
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
