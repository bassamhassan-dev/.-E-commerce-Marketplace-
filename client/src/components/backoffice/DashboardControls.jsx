import { RefreshCw } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { formatCount, toDigits } from '../../lib/format';
import { useLanguage } from '../../stores/language';
import { cn } from '../../lib/utils';

const RANGES = [
  { days: 7, label: 'bo.range.days' },
  { days: 14, label: 'bo.range.days' },
  { days: 30, label: 'bo.range.days' },
  { days: 90, label: 'bo.range.days' },
];

/** How far back the screen looks. One control, above everything it changes. */
export function RangeSwitch({ value, onChange, disabled }) {
  const t = useCopy();

  return (
    <div
      role="group"
      aria-label={t('bo.range.aria')}
      className="inline-flex items-center gap-0.5 rounded-pill border border-line bg-surface p-0.5"
    >
      {RANGES.map((range) => {
        const active = range.days === value;

        return (
          <button
            key={range.days}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(range.days)}
            className={cn(
              'whitespace-nowrap rounded-pill px-2.5 py-1.5 font-head text-[11.5px] font-extrabold transition-colors duration-200 disabled:opacity-60 max-[560px]:px-2',
              active ? 'bg-ink text-gold' : 'text-muted hover:bg-surface2 hover:text-body',
            )}
          >
            {/* On a phone the row has no room for the word, so the number
                stands alone and the button's own label carries the meaning. */}
            <span className="max-[560px]:hidden">{t(range.label, { count: range.days })}</span>
            <span className="hidden max-[560px]:inline">{formatCount(range.days)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** When this screen was read, and the way to read it again. */
export function UpdatedAt({ at, loading, onRefresh }) {
  const t = useCopy();
  const lang = useLanguage((state) => state.lang);
  const clock = at
    ? new Date(at).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;
  const time = clock && lang === 'en' ? clock : clock && toDigits(clock);

  return (
    <div className="flex items-center gap-1.5">
      {time ? (
        <span className="whitespace-nowrap text-[11.5px] text-muted">
          {t('bo.updated', { time })}
        </span>
      ) : null}
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label={t('bo.refresh')}
        title={t('bo.refresh')}
        className="grid h-11 w-11 place-items-center rounded-pill border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-body disabled:opacity-60"
      >
        <RefreshCw
          className={cn('h-[15px] w-[15px]', loading && 'animate-spin motion-reduce:animate-none')}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
