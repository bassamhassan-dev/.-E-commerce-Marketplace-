import { useCopy } from '../../lib/copy';
import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { imageUrl } from '../../lib/image';
import { cn } from '../../lib/utils';
import { BRAND } from '../../brand';
import { BrandMark } from '../BrandMark';

/**
 * The doorway the mark is built around, drawn on its own: two jambs and a round
 * head, one continuous stroke, standing open at the floor. It is the opening of
 * the window, so it does two jobs: it is drawn as a frame, and it is the shape
 * the goods are seen through.
 */
const ARCH_PATH = 'M30 200 V120 A120 120 0 0 1 270 120 V200';

/** Where the opening is, in the drawing's own units. */
const DOOR_TOP = 0;
const DOOR_HEIGHT = 200;
const PHOTO_WIDTH = 100;
const PHOTO_PITCH = 110;
const PHOTO_COUNT = 4;

const CLIP_ID = 'dokkan-window-door';

/**
 * الشباك: the store introducing itself, once, between the shelves.
 *
 * A brand block, not a shelf: its place on the page is fixed, and it carries no
 * rule and no order. It is a shop window, so the goods are seen *through* it and
 * nowhere else: the band is ink, the arch is the frame, and the real products of
 * the catalogue pass clipped to the opening. Nothing is drawn outside the door.
 *
 * The sequence, once, as it comes into view: the arch draws itself in gold, the
 * products pass through the opening, the arch settles into the mark with دكان
 * under it, and the line arrives last. It ends on the brand rather than on a
 * moving picture, because a permanent animation burns a phone's battery and
 * stops being charming in ten seconds.
 *
 * With prefers-reduced-motion this is the same composition at rest, not a
 * degraded one: the mark, the wordmark and the line, still. The heights are
 * reserved, so nothing on the page moves when the block arrives.
 */
export function BrandWindow({ line, photos = [] }) {
  const t = useCopy();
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

  // Two copies of the same short run of goods, so the pass can travel its own
  // width and the opening never shows a gap at either end.
  const run = photos.slice(0, PHOTO_COUNT);
  const strip = run.length ? [...run, ...run] : [];

  return (
    <section
      ref={ref}
      aria-label={t('window.label')}
      className={cn(
        'window relative overflow-hidden bg-ink py-8 max-[900px]:py-7 max-[560px]:py-6',
        phase !== 'idle' && 'is-in',
        phase === 'paused' && 'is-paused',
      )}
    >
      <div className="relative mx-auto flex h-[290px] w-full max-w-[1180px] items-center justify-center px-5 max-[900px]:h-[250px] max-[560px]:h-[230px] max-[560px]:px-3.5">
        {/* The window itself: the goods are clipped to the opening, and the frame
            is the only thing drawn outside them. */}
        <svg
          viewBox="0 0 300 200"
          fill="none"
          aria-hidden="true"
          className="window-door absolute h-[290px] w-[435px] max-[900px]:h-[250px] max-[900px]:w-[375px] max-[560px]:h-[230px] max-[560px]:w-[345px]"
        >
          <defs>
            <clipPath id={CLIP_ID}>
              <path d={ARCH_PATH} />
            </clipPath>
          </defs>

          <g clipPath={`url(#${CLIP_ID})`}>
            {strip.length ? (
              <g className="window-track">
                {strip.map((photo, index) => (
                  <image
                    key={`${photo.slug}-${index}`}
                    href={imageUrl(photo.image.url, 'tile')}
                    x={30 + index * PHOTO_PITCH}
                    y={DOOR_TOP}
                    width={PHOTO_WIDTH}
                    height={DOOR_HEIGHT}
                    preserveAspectRatio="xMidYMid slice"
                  />
                ))}
              </g>
            ) : null}
            {/* The scrim sits inside the opening, so the frame reads over the
                goods without the goods being hidden by anything outside them. */}
            <rect x="0" y="0" width="300" height="200" fill="#0F1E1B" opacity="0.3" />
          </g>

          <path
            d={ARCH_PATH}
            pathLength="1"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-gold"
          />
        </svg>

        {/* What the window settles into: the mark he asked to see, and the name. */}
        <div className="window-lockup absolute inset-0 flex flex-col items-center justify-end gap-2 pb-1">
          <BrandMark className="h-[62px] w-[62px] max-[560px]:h-[54px] max-[560px]:w-[54px]" />
          <span className="font-head text-[27px] font-extrabold leading-none text-white max-[560px]:text-[24px]">
            {BRAND.name}
          </span>
          <span className="mt-1 font-latin text-[9.5px] font-semibold uppercase leading-none tracking-[0.38em] text-gold [text-indent:0.38em]">
            {BRAND.latin}
          </span>
        </div>
      </div>

      <div className="relative mx-auto mt-6 max-w-[620px] px-5 text-center max-[560px]:mt-4 max-[560px]:px-4">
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
