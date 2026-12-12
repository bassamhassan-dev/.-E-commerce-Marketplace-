import { CircleCheck } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { navigate } from '../../lib/router';
import { cn } from '../../lib/utils';

const TONE = {
  gold: 'border-gold/45 bg-gold-tint text-gold-deep',
  danger: 'border-danger/35 bg-danger-tint text-danger',
  link: 'border-link/30 bg-link-tint text-link-deep',
};

/**
 * The first thing on the screen: what is waiting on a person.
 *
 * A dashboard that opens with totals answers "how are we doing"; this strip
 * answers "what do I do now", which is the question that actually stops
 * someone scrolling. It disappears entirely when there is nothing to do, and
 * says so in one line rather than showing five empty boxes.
 */
/* One item, as a button when the screen it belongs to exists. */
function Wrapper({ href, className, children }) {
  if (!href) return <div className={className}>{children}</div>;

  return (
    <button type="button" onClick={() => navigate(href)} className={className}>
      {children}
    </button>
  );
}

export function AttentionStrip({ items }) {
  const t = useCopy();

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-link/25 bg-link-tint px-4 py-3">
        <CircleCheck
          className="h-[18px] w-[18px] shrink-0 text-link-deep"
          strokeWidth={2.2}
          aria-hidden="true"
        />
        <p className="font-head text-[12.5px] font-extrabold text-link-deep">
          {t('bo.attention.none')}
        </p>
      </div>
    );
  }

  return (
    <section aria-label={t('bo.attention.aria')}>
      <ul className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(232px,1fr))]">
        {items.map(({ key, Icon, tone, count, title, detail, href }) => (
          <li key={key}>
            <Wrapper
              href={href}
              className={cn(
                'flex w-full items-center gap-3 rounded-md border px-3.5 py-3 text-start',
                TONE[tone] ?? TONE.gold,
                href && 'transition-shadow hover:shadow-2',
              )}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-white/55">
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate font-head text-[12px] font-extrabold leading-snug">
                  {title}
                </p>
                {detail ? (
                  <p className="mt-0.5 truncate text-[10.5px] opacity-80">{detail}</p>
                ) : null}
              </div>

              <span className="shrink-0 rounded-full bg-white/60 px-2.5 py-1 font-head text-[12.5px] font-extrabold leading-none">
                {count}
              </span>
            </Wrapper>
          </li>
        ))}
      </ul>
    </section>
  );
}
