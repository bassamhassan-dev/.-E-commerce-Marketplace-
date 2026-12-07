import { RefreshCw } from 'lucide-react';

import { toArabicDigits } from '../../../lib/format';
import { cn } from '../../../lib/utils';

const RANGES = [
  { days: 7, label: '٧ أيام' },
  { days: 14, label: '١٤ يوم' },
  { days: 30, label: '٣٠ يوم' },
  { days: 90, label: '٩٠ يوم' },
];

/** How far back the screen looks. One control, above everything it changes. */
export function RangeSwitch({ value, onChange, disabled }) {
  return (
    <div
      role="group"
      aria-label="المدة اللي الشاشة بتحسبها"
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
              'rounded-pill px-2.5 py-1.5 font-head text-[11.5px] font-extrabold transition-colors duration-200 disabled:opacity-60',
              active ? 'bg-ink text-gold' : 'text-muted hover:bg-surface2 hover:text-body',
            )}
          >
            {range.label}
          </button>
        );
      })}
    </div>
  );
}

/** When this screen was read, and the way to read it again. */
export function UpdatedAt({ at, loading, onRefresh }) {
  const time = at
    ? toArabicDigits(
        new Date(at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      )
    : null;

  return (
    <div className="flex items-center gap-1.5">
      {time ? <span className="text-[11.5px] text-muted">آخر تحديث {time}</span> : null}
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        aria-label="تحديث الأرقام"
        title="تحديث الأرقام"
        className="grid h-8 w-8 place-items-center rounded-pill border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-body disabled:opacity-60"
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
