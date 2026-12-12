import { useCopy } from '../../lib/copy';
import { useState } from 'react';
import { MessageSquareHeart } from 'lucide-react';

import { sendFeedback } from '../../api/feedback';
import { useAuth } from '../../context/AuthContext';
import { currentPath } from '../../lib/router';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Dialog, DialogCloseButton, DialogTitle } from '../ui/dialog';

const TYPES = [
  { value: 'suggestion', label: 'feedback.type.suggestion' },
  { value: 'complaint', label: 'feedback.type.complaint' },
  { value: 'bug', label: 'feedback.type.bug' },
  { value: 'other', label: 'feedback.type.other' },
];

const MIN_MESSAGE = 10;
const MAX_MESSAGE = 2000;

/**
 * Feedback to the site itself - not to a seller, and not about one order.
 *
 * It is deliberately small: a type, a message, and an address only when the
 * sender has no account. The page they were on goes with it, so the message
 * arrives with the screen it is about.
 */
export function FeedbackDialog({ open, onOpenChange }) {
  const t = useCopy();
  const { user } = useAuth();
  const [type, setType] = useState('suggestion');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);

  function reset() {
    setType('suggestion');
    setMessage('');
    setEmail('');
    setState('idle');
    setError(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (state === 'sending') return;

    setState('sending');
    setError(null);

    try {
      await sendFeedback({
        type,
        message: message.trim(),
        email: user ? undefined : email.trim(),
        page: currentPath(),
      });
      setState('sent');
    } catch (failure) {
      setState('idle');
      setError(
        failure.code === 'VALIDATION_ERROR'
          ? failure.details?.[0]?.message || t('feedback.err.details')
          : failure.message || t('feedback.err.send'),
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      labelledBy="feedback-title"
    >
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <DialogTitle id="feedback-title" className="font-head text-[16px] font-extrabold">
          {t('feedback.title')}
        </DialogTitle>
        <DialogCloseButton aria-label={t('feedback.close')} />
      </header>

      {state === 'sent' ? (
        <div className="px-6 py-10 text-center">
          <MessageSquareHeart
            className="mx-auto h-12 w-12 text-gold-deep"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="mt-3 font-head text-[17px] font-extrabold">{t('feedback.thanksTitle')}</p>
          <p className="mt-1.5 text-[13.5px] leading-[1.8] text-muted">
            {t('feedback.thanksBody')}
          </p>
          <Button className="mt-5" variant="outline" onClick={() => onOpenChange(false)}>
            {t('feedback.ok')}
          </Button>
        </div>
      ) : (
        <form className="px-5 py-4" onSubmit={submit}>
          <p className="text-[13px] leading-[1.8] text-muted">
            {t('feedback.intro')}
          </p>

          <fieldset className="mt-3.5">
            <legend className="mb-1.5 text-[12.5px] font-bold text-muted">{t('feedback.typeLegend')}</legend>
            <div className="flex flex-wrap gap-2">
              {TYPES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={type === option.value}
                  onClick={() => setType(option.value)}
                  className={cn(
                    'rounded-pill border px-3 py-1.5 text-[12.5px] font-bold transition-all duration-200',
                    type === option.value
                      ? 'border-chip-on bg-chip-on text-chip-on-text'
                      : 'border-line bg-chip text-muted hover:border-line-strong hover:text-body',
                  )}
                >
                  {t(option.label)}
                </button>
              ))}
            </div>
          </fieldset>

          <label
            htmlFor="feedback-message"
            className="mt-3.5 block text-[12.5px] font-bold text-muted"
          >
            {t('feedback.messageLabel')}
          </label>
          <textarea
            id="feedback-message"
            required
            minLength={MIN_MESSAGE}
            maxLength={MAX_MESSAGE}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
            placeholder={t('feedback.messagePlaceholder')}
            className="mt-1.5 w-full resize-y rounded-sm border border-line bg-surface2 px-3 py-2.5 text-[14px] leading-[1.8] text-body outline-none transition-colors placeholder:text-placeholder focus:border-line-strong"
          />
          <p className="mt-1 text-end text-[11px] text-muted">
            {message.length} / {MAX_MESSAGE}
          </p>

          {!user ? (
            <>
              <label
                htmlFor="feedback-email"
                className="mt-2 block text-[12.5px] font-bold text-muted"
              >
                {t('feedback.emailLabel')}
              </label>
              <input
                id="feedback-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
                className="mt-1.5 w-full rounded-sm border border-line bg-surface2 px-3 py-2.5 text-[14px] text-body outline-none transition-colors placeholder:text-placeholder focus:border-line-strong"
              />
            </>
          ) : (
            <p className="mt-2 text-[12px] text-muted">{t('feedback.emailNote')}</p>
          )}

          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-sm bg-danger-tint px-3 py-2 text-[13px] font-bold text-danger"
            >
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2">
            <Button type="button" variant="quiet" onClick={() => onOpenChange(false)}>
              {t('feedback.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={state === 'sending' || message.trim().length < MIN_MESSAGE}
            >
              {state === 'sending' ? t('feedback.sending') : t('feedback.send')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
