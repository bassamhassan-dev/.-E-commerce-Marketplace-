import { useEffect, useRef, useState } from 'react';

import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BrandLockup } from '../BrandMark';

/** One turn of the arc, in seconds. Slow enough to read as breathing, not spinning. */
const TURN_SECONDS = 15;
/** The word-by-word reveal: each word, then the gap before the next one. */
const WORD_MS = 220;
const GAP_MS = 380;

/**
 * The brand moment: a ring, the lockup, one line, and a single arc going round.
 *
 * It replaced the shop door, which was a nine-second timeline of staged beats
 * that filled a phone screen with a brown slab. This is one idea and nothing
 * else: no images, no product photography, and nothing moving except the arc.
 *
 * The arc is a third of the circle drawn with a dash on an SVG, and it is turned
 * by a CSS transform on a wrapper. Recomputing a stroke offset in JavaScript
 * every frame would cost frames on the phones this is mostly read on; a
 * transform is handed to the compositor.
 */
export function BrandMoment({ line }) {
  const t = useCopy();
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  /* The line is the admin's, not the component's: the panel next to this block
     in the back office edits exactly this sentence. The built-in line is only
     what shows when the record has none. */
  const text = nameOf(line) || t('app.portalLine');
  const words = text.split(/\s+/).filter(Boolean);
  /* A line longer than the one this was drawn for wraps to a second line inside
     the ring, so it steps down a size rather than running out of the circle. */
  const long = words.length > 5;

  /* Once, when a third of the section is on screen, and never again: a line that
     replays every time the reader scrolls past it is a flicker, not a moment. */
  useEffect(() => {
    const node = ref.current;
    if (!node || seen || reduced) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [seen, reduced]);

  const shown = reduced || seen;

  return (
    <section
      ref={ref}
      className="flex justify-center px-4 py-16 max-[560px]:py-12 sm:py-24"
      aria-label={t('app.brandMoment')}
    >
      <div className="relative h-[280px] w-[280px] shrink-0 sm:h-[340px] sm:w-[340px]">
        {/* The ring and its arc. The viewBox is square, so the dash is a third of
            2πr whatever the rendered size. */}
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <circle
            cx="100"
            cy="100"
            r="98"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-gold/35"
          />
          <g
            className={reduced ? undefined : 'brand-arc'}
            style={{ transformOrigin: '100px 100px', animationDuration: `${TURN_SECONDS}s` }}
          >
            <circle
              cx="100"
              cy="100"
              r="98"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="205.25 410.5"
              transform="rotate(-90 100 100)"
              className="text-gold"
            />
            {/* The dot rides the leading end of the arc. */}
            <circle cx="100" cy="2" r="3.4" className="fill-current text-gold" />
          </g>
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
          <BrandLockup size="sm" tone="dark" />
          <p
            className={
              long
                ? 'flex max-w-[88%] flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-head text-[12.5px] font-extrabold leading-relaxed text-body sm:text-[13.5px]'
                : 'flex max-w-[88%] flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-head text-[14px] font-extrabold leading-relaxed text-body sm:text-[15.5px]'
            }
          >
            {words.map((word, index) => (
              <span
                key={`${word}-${index}`}
                className="inline-block transition-[opacity,transform] ease-out-soft"
                style={{
                  transitionDuration: `${WORD_MS}ms`,
                  transitionDelay: shown ? `${index * GAP_MS}ms` : '0ms',
                  opacity: shown ? 1 : 0,
                  transform: shown ? 'none' : 'translateY(6px)',
                }}
              >
                {word}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
