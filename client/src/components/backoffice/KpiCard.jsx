import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

import { toDigits } from '../../lib/format';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';

const TONES = {
  gold: 'bg-gold-tint text-gold-deep',
  link: 'bg-link-tint text-link-deep',
  ink: 'bg-ink text-gold',
  danger: 'bg-danger-tint text-danger',
};

/**
 * One number that matters, with the thing that gives it meaning under it.
 *
 * The icon is not decoration: it is the same icon the screen's own section
 * uses, so a reader can find the card again from its shape alone.
 */
export function KpiCard({
  label,
  value,
  unit,
  hint,
  Icon,
  tone = 'gold',
  delta = null,
  href = null,
}) {
  /* A card that counts something is a door to the thing it counts. Without a
     destination it stays a plain card rather than pretending to be one. */
  const Wrapper = href ? 'button' : 'article';

  return (
    <Wrapper
      {...(href ? { type: 'button', onClick: () => navigate(href) } : {})}
      className={cn(
        'flex min-w-0 flex-col rounded-md border border-line bg-surface p-4 text-start shadow-1',
        href && 'transition-colors hover:border-gold/60 hover:shadow-2',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-head text-[12px] font-extrabold leading-snug text-muted">
          {label}
        </p>
        {Icon ? (
          <span
            className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-sm', TONES[tone])}
            aria-hidden="true"
          >
            <Icon className="h-[17px] w-[17px]" strokeWidth={2} />
          </span>
        ) : null}
      </div>

      <p className="mt-2.5 flex items-baseline gap-1.5 font-head text-[27px] font-extrabold leading-none tracking-tight text-body">
        {value}
        {unit ? <span className="text-[12.5px] font-bold text-muted">{unit}</span> : null}
      </p>

      <div className="mt-2.5 flex items-center gap-1.5">
        {delta && Number.isFinite(delta.value) && delta.value !== 0 ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-pill px-1.5 py-0.5 font-head text-[10.5px] font-extrabold',
              delta.value > 0 ? 'bg-link-tint text-link-deep' : 'bg-danger-tint text-danger',
            )}
          >
            {delta.value > 0 ? (
              <ArrowUpRight className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
            )}
            {toDigits(Math.abs(delta.value))}%
          </span>
        ) : null}
        {hint ? <p className="min-w-0 text-[11.5px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
    </Wrapper>
  );
}
