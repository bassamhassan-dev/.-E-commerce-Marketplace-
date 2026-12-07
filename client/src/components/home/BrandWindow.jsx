import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';

/**
 * The doorway the mark is built around, drawn on its own: two jambs and a round
 * head, one continuous stroke, standing open at the floor. It is drawn rather
 * than filled so the goods are seen through the door instead of behind a gold
 * slab, which is the whole point of the block.
 */
const ARCH_PATH = 'M30 212 V110 A70 70 0 0 1 170 110 V212';

/**
 * الشباك: the store introducing itself, once, between the shelves.
 *
 * A brand block, not a shelf: its place on the page is fixed, and it carries no
 * rule and no order. As it comes into view the arch draws itself in gold, the
 * real products of the catalogue pass behind it, and the line arrives last. The
 * pass runs once and comes to rest as a still row of goods: a permanent
 * animation burns a phone's battery and stops being charming in ten seconds.
 *
 * With prefers-reduced-motion this is the same composition at rest, not a
 * degraded one: arch fully drawn, products still, line visible. The height is
 * reserved by the fixed heights below, so nothing on the page moves when the
 * block arrives.
 */
export function BrandWindow({ line, photos = [] }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  // idle -> running -> (paused while it is off screen) -> running ...
  const [phase, setPhase] = useState(reduced ? 'running' : 'idle');

  useEffect(() => {
    if (reduced) return undefined;

    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) {
      setPhase('running');
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setPhase('running');
          else setPhase((current) => (current === 'running' ? 'paused' : current));
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  if (!line) return null;

  // Two copies side by side: the pass ends exactly where it started, so the band
  // rests as a full row of products instead of stopping half empty.
  const track = photos.length ? [...photos, ...photos] : [];

  return (
    <section
      ref={ref}
      aria-label="شباك دكان"
      className={cn(
        'window relative overflow-hidden bg-ink py-14 max-[900px]:py-11 max-[560px]:py-9',
        phase !== 'idle' && 'is-in',
        phase === 'paused' && 'is-paused',
      )}
    >
      <div className="relative h-[232px] w-full overflow-hidden max-[900px]:h-[198px] max-[560px]:h-[168px]">
        {track.length ? (
          <div className="absolute inset-0 flex items-center overflow-hidden" aria-hidden="true">
            <div className="window-track flex w-max items-center gap-3 max-[560px]:gap-2">
              {track.map((photo, index) => (
                <span
                  key={`${photo.slug}-${index}`}
                  className="block h-[136px] w-[172px] shrink-0 overflow-hidden rounded-sm bg-ink2 max-[900px]:h-[116px] max-[900px]:w-[148px] max-[560px]:h-[94px] max-[560px]:w-[120px]"
                >
                  <img
                    src={photo.image.url}
                    alt=""
                    /* eager: half of the row starts off screen, and a lazy
                       photo there arrives as an empty tile in the window. */
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* The goods come out of the dark at one edge and go back into it at the
            other, and sit under a scrim so the gold door reads over them. */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-[16%] bg-gradient-to-r from-ink to-transparent"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[16%] bg-gradient-to-l from-ink to-transparent"
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-0 bg-ink/45" aria-hidden="true" />

        <div className="relative flex h-full items-center justify-center px-5 max-[560px]:px-3.5">
          <svg
            viewBox="0 0 200 220"
            fill="none"
            aria-hidden="true"
            className="window-arch h-[224px] w-[204px] text-gold max-[900px]:h-[192px] max-[900px]:w-[175px] max-[560px]:h-[162px] max-[560px]:w-[148px]"
          >
            <path
              d={ARCH_PATH}
              pathLength="1"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      <div className="relative mx-auto mt-7 max-w-[620px] px-5 text-center max-[560px]:mt-5 max-[560px]:px-4">
        <span
          className="window-rule mx-auto mb-4 block h-[2px] w-10 rounded-pill bg-gold max-[560px]:mb-3"
          aria-hidden="true"
        />
        <p className="window-line font-head text-[27px] font-extrabold leading-[1.45] text-paper max-[900px]:text-[23px] max-[560px]:text-[19.5px]">
          {line}
        </p>
      </div>
    </section>
  );
}
