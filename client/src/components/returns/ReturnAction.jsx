import { Loader2, Undo2 } from 'lucide-react';
import { useState } from 'react';

import { openReturn } from '../../api/returns';
import { registerCopy, useCopy } from '../../lib/copy';
import { returns } from '../../lib/copy/returns';
import { formatDate } from '../../lib/orderStatus';
import {
  RETURN_REASONS,
  RETURN_STATUS_TONE,
  reasonHintKey,
  reasonKey,
  returnableSeller,
  statusKey,
} from '../../lib/returns';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogCloseButton, DialogTitle } from '../ui/dialog';

registerCopy(returns);

const ERROR_COPY = {
  RETURN_WINDOW_CLOSED: 'ret.windowClosed',
  RETURN_ALREADY_EXISTS: 'ret.alreadyOpen',
  INVALID_STATE_TRANSITION: 'ret.notDelivered',
};

/**
 * The way in: one action on a delivered parcel, or the return that already
 * exists, in the same place on the card.
 *
 * The button is offered only while the server would say yes, and when it is
 * not offered the line under it says which rule stopped it, so nobody is left
 * guessing why the option is missing.
 */
export function ReturnAction({ seller, existing, onOpened }) {
  const t = useCopy();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (existing) {
    return (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-surface2 px-3 py-2">
        <div className="flex items-center gap-2">
          <Undo2 className="h-4 w-4 text-gold-deep" strokeWidth={2} aria-hidden="true" />
          <span className="text-[12.5px] font-bold">{t('ret.follow')}</span>
          <Badge kind={RETURN_STATUS_TONE[existing.status] ?? 'tint'} size="md">
            {t(statusKey(existing.status))}
          </Badge>
        </div>
        <Button size="sm" variant="outline" onClick={() => navigate('/returns/' + existing.id)}>
          {t('ret.follow')}
        </Button>
      </div>
    );
  }

  const gate = returnableSeller(seller);

  if (!gate.canAsk) {
    const line =
      gate.why === 'closed'
        ? t('ret.windowClosed')
        : gate.why === 'no_date'
          ? t('ret.noDate')
          : t('ret.notDelivered');

    return <p className="mt-2 text-[11.5px] text-muted">{line}</p>;
  }

  const submit = async () => {
    if (!reason) {
      setError(t('ret.askReasonRequired'));
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const created = await openReturn({
        sellerOrderId: seller.id,
        reason,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setOpen(false);
      if (onOpened) onOpened(created);
      navigate('/returns/' + created.id);
    } catch (problem) {
      const key = ERROR_COPY[problem.code];
      setError(key ? t(key) : problem.message || t('ret.askFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-surface2 px-3 py-2">
      <p className="text-[11.5px] text-muted">
        {t('ret.windowOpen', { date: formatDate(gate.closesAt.toISOString()) })}
      </p>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Undo2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        {t('ret.ask')}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setError(null);
        }}
        labelledBy="return-ask-title"
        widthClass="w-[min(520px,calc(100vw-32px))]"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <DialogTitle id="return-ask-title" className="font-head text-[17px] font-extrabold">
              {t('ret.askTitle')}
            </DialogTitle>
            <p className="mt-1 text-[12.5px] leading-[1.7] text-muted">{t('ret.askIntro')}</p>
          </div>
          <DialogCloseButton />
        </header>

        <div className="grid gap-3 overflow-y-auto px-5 py-4">
          <div role="radiogroup" aria-label={t('ret.askTitle')} className="grid gap-2">
            {RETURN_REASONS.map((option) => {
              const checked = reason === option;

              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => {
                    setReason(option);
                    setError(null);
                  }}
                  className={cn(
                    'flex items-start gap-3 rounded-sm border px-3 py-2.5 text-start transition-colors',
                    checked
                      ? 'border-gold bg-gold-tint/40'
                      : 'border-line bg-surface hover:border-line-strong',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                      checked ? 'border-gold bg-gold' : 'border-line-strong bg-surface',
                    )}
                    aria-hidden="true"
                  >
                    {checked ? <span className="h-1.5 w-1.5 rounded-full bg-ink" /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-bold">{t(reasonKey(option))}</span>
                    <span className="mt-0.5 block text-[11.5px] text-muted">
                      {t(reasonHintKey(option))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="return-note"
              className="mb-1.5 block text-[12.5px] font-extrabold text-muted"
            >
              {t('ret.askNote')}
            </label>
            <textarea
              id="return-note"
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('ret.askNotePlaceholder')}
              className="min-h-[76px] w-full rounded-sm border border-line bg-surface2 px-3 py-2 text-[13.5px] outline-none focus:border-gold focus:ring-2 focus:ring-gold/25"
            />
          </div>

          {error ? <p className="text-[12px] font-bold text-danger">{error}</p> : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
          <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={busy}>
            {t('ret.askCancel')}
          </Button>
          <Button
            size="sm"
            variant="dark"
            onClick={submit}
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
            ) : null}
            {busy ? t('ret.askSending') : t('ret.askSubmit')}
          </Button>
        </footer>
      </Dialog>
    </div>
  );
}
