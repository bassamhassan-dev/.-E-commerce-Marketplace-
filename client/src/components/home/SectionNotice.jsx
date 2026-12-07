import { useCopy } from '../../lib/copy';

/**
 * A read that failed, said plainly.
 *
 * A section that cannot load its data must not leave a placeholder that never
 * resolves, and must not quietly fill with sample content either: it says what
 * happened, offers the one thing that can help, and leaves the rest of the page
 * working around it.
 */
export function SectionNotice({ message, actionLabel, onRetry }) {
  const t = useCopy();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3.5"
    >
      <p className="text-[14px] font-bold">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[38px] items-center rounded-pill bg-gold px-4 font-head text-[13.5px] font-extrabold text-ink transition-all duration-200 hover:bg-gold-strong active:scale-[0.98]"
        >
          {actionLabel || t('section.retry')}
        </button>
      ) : null}
    </div>
  );
}
