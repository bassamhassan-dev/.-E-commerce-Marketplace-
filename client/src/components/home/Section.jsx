import { ArrowLeft } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';
import { Reveal } from '../Reveal';

/**
 * One rhythm for every shelf on the homepage.
 *
 * The same width, the same space above, the same gold bar and heading scale,
 * and the same "see all" pill, so a shelf reads as another shelf instead of a
 * section that arrived from another site. The reveal lives here too, which is
 * why every shelf comes up the same way as it scrolls into view.
 */
export function Section({ id, title, action, className, children }) {
  const headingId = id ? `${id}-title` : undefined;

  return (
    <Reveal
      as="section"
      id={id}
      aria-labelledby={title ? headingId : undefined}
      className={cn(
        'mx-auto mt-7 w-full max-w-[1280px] scroll-mt-[112px] px-5 max-[900px]:scroll-mt-[150px] max-[560px]:px-3.5',
        className,
      )}
    >
      {title ? (
        <div className="mb-3.5 flex items-end justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-[24px] w-1 rounded-[3px] bg-gold" aria-hidden="true" />
            <h2 id={headingId} className="text-[21px] font-extrabold max-[760px]:text-[18px]">
              {title}
            </h2>
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </Reveal>
  );
}

/** "شوف الكل", one shape wherever a shelf offers it. */
export function SeeAll({ onClick, label }) {
  const t = useCopy();
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3 py-1.5 text-[13.5px] font-bold text-link transition-colors hover:bg-link-tint"
    >
      {label || t('section.seeAll')}
      <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}
