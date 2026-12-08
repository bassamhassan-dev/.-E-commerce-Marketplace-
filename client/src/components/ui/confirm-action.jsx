import { useEffect, useRef, useState } from 'react';

import { useConfirmStore } from '../../stores/confirm';
import { useCopy } from '../../lib/copy';
import { arabicCount, toDigits } from '../../lib/format';
import { readLanguage } from '../../stores/language';
import { cn } from '../../lib/utils';
import { Dialog, DialogTitle } from './dialog';

/**
 * One confirmation for the whole app.
 *
 * Two shapes, one component:
 *  - a plain confirmation, for something a person asked for and can undo;
 *  - a confirmation with a countdown, for something that cannot be undone. The
 *    confirm button is held for a few seconds so a misplaced click has time to
 *    be noticed and stopped.
 *
 * `ask()` returns a promise that resolves true only when the person confirmed.
 * The dialog is drawn from the same primitives as the rest of the app, so it
 * carries the same overlay, the same surface and the same shadow.
 */
export function ConfirmAction({
  open,
  title,
  body,
  object,
  objectLabel,
  consequences,
  requireText,
  noteLabel,
  notePlaceholder,
  confirmLabel,
  cancelLabel,
  countdown = 0,
  tone = 'gold',
  onConfirm,
  onCancel,
}) {
  const t = useCopy();
  const [left, setLeft] = useState(countdown);
  const [typed, setTyped] = useState('');
  const [note, setNote] = useState('');
  const timer = useRef(null);

  /* A second, deliberate step for the one action nobody can undo. The confirm
     button stays inert until the name is typed, so a stray tap cannot delete an
     account the way it can dismiss a dialog. */
  useEffect(() => {
    if (!open) {
      setTyped('');
      setNote('');
    }
  }, [open]);

  const typedOk = !requireText || typed.trim() === requireText;

  useEffect(() => {
    if (!open) return undefined;
    setLeft(countdown);
    if (!countdown) return undefined;
    timer.current = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timer.current);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer.current);
  }, [open, countdown]);

  const held = left > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onCancel()}
      widthClass="w-[min(520px,calc(100vw-32px))]"
    >
      <div className="w-full p-6 max-[560px]:p-5">
        <DialogTitle className="font-head text-[19px] font-extrabold text-body">
          {title}
        </DialogTitle>
        {body ? <p className="mt-2 text-[14px] leading-relaxed text-muted">{body}</p> : null}

        {object ? (
          <div className="mt-3 rounded-sm border border-line bg-surface2 px-3 py-2">
            {objectLabel ? <p className="text-[11px] font-bold text-muted">{objectLabel}</p> : null}
            <p className="mt-0.5 break-all text-[13.5px] font-extrabold text-body" dir="auto">
              {object}
            </p>
          </div>
        ) : null}

        {consequences?.length ? (
          <>
            {/* The heading is what tells a reader these lines are the loss, not
                what survives, so a destructive dialog never leaves them to
                infer it from the dots. */}
            <p className="mt-4 text-[12px] font-bold text-body">{t('confirm.lostHeading')}</p>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {consequences.map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-2 text-[13px] leading-relaxed text-muted"
                >
                  <span
                    className={cn(
                      'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                      tone === 'danger' ? 'bg-danger-bg' : 'bg-gold',
                    )}
                    aria-hidden="true"
                  />
                  {line}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {noteLabel ? (
          <label className="mt-4 block">
            <span className="text-[12px] font-bold text-body">{noteLabel}</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={notePlaceholder}
              className="mt-1.5 h-[42px] w-full rounded-sm border border-line bg-surface px-3 text-[13.5px] text-body outline-none focus:border-gold-strong"
              autoComplete="off"
            />
          </label>
        ) : null}

        {requireText ? (
          <label className="mt-4 block">
            <span className="text-[12px] font-bold text-body">
              {t('confirm.typeToConfirm', { word: requireText })}
            </span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="mt-1.5 h-[42px] w-full rounded-sm border border-line bg-surface px-3 text-[13.5px] text-body outline-none focus:border-gold-strong"
              autoComplete="off"
              dir="auto"
            />
          </label>
        ) : null}

        {countdown ? (
          /* Red is for what cannot be undone. Turning a shelf off can be turned
             back on, so its countdown stays in the hint tone. */
          <p
            className={cn(
              'mt-3 text-[13px] font-bold',
              tone === 'danger' ? 'text-danger' : 'text-muted',
            )}
            role="status"
            aria-live="polite"
          >
            {held
              ? readLanguage() === 'en'
                ? t('confirm.window', { count: left })
                : `تقدر تلغي خلال ${arabicCount(left, {
                    one: 'ثانية واحدة',
                    two: 'ثانيتين',
                    few: 'ثواني',
                    many: 'ثانية',
                  })}`
              : t('confirm.expired')}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            autoFocus
            className="inline-flex min-h-[42px] items-center justify-center rounded-pill border border-line-strong px-5 text-[13.5px] font-bold text-body transition-colors duration-200 hover:bg-hover-solid hover:text-hover-solid-text"
          >
            {cancelLabel || t('confirm.cancel')}
          </button>
          <button
            type="button"
            disabled={held || !typedOk}
            onClick={() => onConfirm({ note: note.trim() })}
            className={cn(
              'inline-flex min-h-[42px] items-center justify-center rounded-pill px-6 font-head text-[14px] font-extrabold transition-all duration-200 active:scale-[0.98]',
              tone === 'danger'
                ? 'bg-danger-bg text-white hover:opacity-90'
                : 'bg-gold text-ink hover:bg-gold-strong hover:shadow-gold',
              /* While it counts the button is inert, so it is drawn as a quiet
                 surface with readable ink rather than a washed-out gold. */
              (held || !typedOk) &&
                (tone === 'danger'
                  ? /* Waiting on the typed confirmation still has to look like a
                       red button that is switched off, not a blank one. */
                    'cursor-not-allowed bg-danger-bg text-white opacity-60'
                  : 'cursor-not-allowed bg-surface2 text-body shadow-none hover:bg-surface2 hover:shadow-none'),
            )}
          >
            {confirmLabel}
            {held ? ` (${toDigits(left)})` : ''}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/** `ask({...})` anywhere under the provider; resolves true on confirm. */
export function useConfirmState() {
  const request = useConfirmStore((state) => state.request);
  const ask = useConfirmStore((state) => state.ask);
  const close = useConfirmStore((state) => state.close);

  return { request, ask, close };
}
