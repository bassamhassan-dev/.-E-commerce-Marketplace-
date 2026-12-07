import { useCallback, useEffect, useState } from 'react';

import { loadBrandWindow, saveBrandWindow } from '../../api/admin';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';
import { adminMessage } from '../../lib/adminError';
import { Button } from '../ui/button';
import { Field, Toggle } from './fields';

/**
 * الشباك, edited from the shelves screen because it is part of the same
 * homepage: the rows, and the one block that is not a row.
 *
 * Two things are his to change, and only two: whether it shows, and the line it
 * says. The photos behind the arch are not here on purpose. They are the newest
 * published products, read from the catalogue when the page loads, so nobody can
 * pin a photo of a product that has since been taken down.
 */
export function BrandWindowPanel() {
  const [row, setRow] = useState(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const load = useCallback(() => {
    setError(null);
    loadBrandWindow()
      .then((next) => {
        setRow(next);
        setDraft((next.line && next.line.ar) || '');
      })
      .catch((problem) => setError(adminMessage(problem)));
  }, []);

  useEffect(load, [load]);

  async function save(body, message) {
    setBusy(true);
    try {
      const next = await saveBrandWindow(body);
      setRow(next);
      setDraft((next.line && next.line.ar) || '');
      toast.show(message);
    } catch (problem) {
      toast.show(adminMessage(problem));
      load();
    } finally {
      setBusy(false);
    }
  }

  const saved = (row && row.line && row.line.ar) || '';
  const changed = draft.trim() !== saved && draft.trim().length > 0;

  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <h2 className="font-head text-[14.5px] font-extrabold text-body">الشباك</h2>
          <p className="mt-1 text-[12px] leading-[1.7] text-muted">
            بلوك ثابت في الصفحة الرئيسية، مش رف: مكانه بين الأرفف ومش بيتحرك بالترتيب. القوس
            الذهبي بيترسم، والصور اللي بتمر وراه هي أحدث منتجات المتجر نفسه، بتتجاب من الكتالوج
            كل مرة، فمفيش صورة هنا تتثبت على منتج اتشال.
          </p>
        </div>

        {row ? (
          <div className="flex items-center gap-2.5">
            <span className="text-[12px] font-bold text-muted">
              {row.isActive ? 'ظاهر على المتجر' : 'مقفول'}
            </span>
            <Toggle
              checked={row.isActive}
              disabled={busy}
              label={row.isActive ? 'اقفل الشباك' : 'شغّل الشباك'}
              onChange={async () => {
                if (row.isActive) {
                  const ok = await confirm({
                    title: 'تقفل الشباك؟',
                    body: 'الشباك هيختفي من المتجر على طول. تقدر تشغّله تاني في أي وقت.',
                    confirmLabel: 'اقفل الشباك',
                    countdown: 3,
                  });
                  if (!ok) return;
                }
                save(
                  { isActive: !row.isActive },
                  row.isActive ? 'الشباك اتقفل، ومش هيظهر على المتجر' : 'الشباك اتشغّل',
                );
              }}
            />
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 rounded-sm border border-danger/40 bg-danger-tint p-3 text-[12px] font-bold text-danger">
          {error}
        </p>
      ) : null}

      {row === null && !error ? (
        <p className="mt-4 text-[12.5px] text-muted">بنحمّل الشباك…</p>
      ) : null}

      {row !== null ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Field
            id="brand-window-line"
            label="الجملة اللي بتظهر تحت القوس"
            className="min-w-[260px] flex-1"
            value={draft}
            maxLength={90}
            onChange={(event) => setDraft(event.target.value)}
            hint="جملة واحدة. مفيش سطر تاني عن الشحن، لأن الشحن مش بيظهر قبل تأكيد الطلب."
          />
          <Button
            type="button"
            size="sm"
            disabled={busy || !changed}
            onClick={() => save({ line: { ar: draft.trim() } }, 'الجملة اتحدّثت')}
          >
            احفظ الجملة
          </Button>
        </div>
      ) : null}
    </section>
  );
}
