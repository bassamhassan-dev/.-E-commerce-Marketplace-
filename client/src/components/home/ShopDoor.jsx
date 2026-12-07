import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';
import { imageUrl } from '../../lib/image';

/**
 * الباب: the shop door, and everything behind it.
 *
 * The name is دكان, so the section opens on the thing the name means: a tall
 * wooden shop door with a glowing pane, our name on the board over it, and the
 * step under it. Then the leaf slides open, the shop is behind it (lit niches
 * with real products), the camera pushes through the shelves, and it settles on
 * the arch with one product on the doorstep, the mark forming above it, the
 * glow, and the line.
 *
 * Wood, glass and light are drawn: gradients and SVG strokes, so they stay
 * sharp at every width and cost no request. The products are the catalogue's.
 *
 * Everything is transform and opacity on a handful of nodes. The loop stops off
 * screen. Under prefers-reduced-motion it is one composed still: the settled
 * frame, the mark and the line, no travel.
 */

const TOTAL_MS = 9000;

const OPEN_START = 0.1;
const OPEN_END = 0.28;
const PUSH_START = 0.28;
const PUSH_END = 0.58;
const SETTLE_START = 0.58;
const SETTLE_END = 0.72;
const MARK_START = 0.72;
const MARK_END = 0.84;
const LINE_START = 0.88;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const beat = (progress, start, end) => ease(clamp01((progress - start) / (end - start)));

/* On a desk the mark and the line stand from the first frame: a door on one
   side and an empty field on the other reads as broken, not minimal. */
const isDesk = () =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 901px)').matches;

const ELECTRONICS = new Set([
  'electronics',
  'mobiles',
  'laptops',
  'headphones',
  'cameras',
  'cables-chargers',
  'appliances',
]);

const GRAIN = [
  'M6 10 C 26 34, 18 62, 32 88 S 26 132, 40 156',
  'M24 6 C 44 32, 34 66, 48 96 S 42 140, 56 164',
  'M42 8 C 62 30, 52 70, 66 100 S 60 146, 74 168',
  'M60 6 C 80 34, 70 68, 84 102 S 78 148, 92 170',
  'M78 10 C 96 36, 88 72, 100 106 S 94 150, 106 172',
];

export function ShopDoor({ doors = [], line }) {
  const t = useCopy();
  const reduced = useReducedMotion();
  /* The door stands on something the shop sells that reads as a real thing in
     the wall's light: an electronics product, not whichever row the sort
     returned first. The niches behind it are the rest of the street, so the
     arch and the shelves never show the same product twice. */
  const heroDoor = doors.find((entry) => ELECTRONICS.has(entry.product.category)) ||
    doors[Math.floor(doors.length / 2)];
  const door = heroDoor;
  const heroProduct = door ? door.product : null;
  const niches = doors.filter((entry) => entry !== heroDoor).slice(0, 5);
  const ready = Boolean(heroProduct && line);

  const stageRef = useRef(null);
  const leafRef = useRef(null);
  const boardRef = useRef(null);
  const casingRef = useRef(null);
  const shopRef = useRef(null);
  const nichesRef = useRef(null);
  const archRef = useRef(null);
  const stepRef = useRef(null);
  const markRef = useRef(null);
  const lineRef = useRef(null);
  const glowRef = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);

  /* Nothing moves until the photos are decoded: a door that opens on empty
     shelves is worse than a door that opens a moment late. */
  useEffect(() => {
    if (!ready) return undefined;
    const urls = [
    ...niches.map((n) => imageUrl(n.product.image.url, 'card')),
    imageUrl(heroProduct.image.url, 'hero'),
  ];
    let alive = true;
    let pending = urls.length;
    const done = () => {
      pending -= 1;
      if (alive && pending <= 0) setLoaded(true);
    };
    urls.forEach((url) => {
      const img = new Image();
      img.onload = done;
      img.onerror = done;
      img.src = url;
      if (img.complete && img.naturalWidth) done();
    });
    return () => {
      alive = false;
    };
  }, [ready, heroProduct, niches]);

  /* Runs only while the block is on screen. */
  useEffect(() => {
    if (reduced || !ready || !loaded) return undefined;
    const node = stageRef.current;
    if (!node || !('IntersectionObserver' in window)) {
      setPlaying(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setPlaying(entry.isIntersecting);
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, ready, loaded]);

  useEffect(() => {
    if (!ready || !loaded) return undefined;

    let frame = 0;
    let start = null;
    let held = 0;

    const paint = (progress) => {
      const desk = isDesk();
      const open = beat(progress, OPEN_START, OPEN_END);
      const push = beat(progress, PUSH_START, PUSH_END);
      const settle = beat(progress, SETTLE_START, SETTLE_END);

      /* The leaf slides open, and the whole door gives the frame to the shop. */
      if (leafRef.current) {
        leafRef.current.style.transform = `translate3d(${-104 * open}%, 0, 0)`;
        leafRef.current.style.opacity = String(lerp(1, 0, push));
      }
      if (boardRef.current) {
        boardRef.current.style.opacity = String(lerp(1, 0, clamp01(progress / 0.18)));
      }
      if (shopRef.current) {
        shopRef.current.style.opacity = String(1 - clamp01((push - 0.62) / 0.38));
        shopRef.current.style.transform = `scale(${lerp(1, 1.16, push)})`;
      }
      /* The door itself gives the frame to the arch: casing, board and step
         leave before the arch has finished arriving, so no frame is a wall. */
      if (casingRef.current) {
        casingRef.current.style.opacity = String(1 - clamp01((progress - SETTLE_START) / 0.12));
      }

      /* The push through the shelves: the niches come at the viewer, then the
         shop gives way to the doorstep. */
      if (nichesRef.current) {
        nichesRef.current.style.transform = `scale(${lerp(1, 3, push)}) translate3d(0, ${lerp(
          0,
          -14,
          push,
        )}%, 0)`;
        nichesRef.current.style.filter = `blur(${lerp(0, 5, clamp01((push - 0.35) / 0.65)).toFixed(2)}px)`;
        nichesRef.current.style.opacity = String(1 - clamp01((progress - (PUSH_END - 0.10)) / 0.10));
      }

      /* The arch, the product on its step, the mark. */
      if (archRef.current) {
        archRef.current.style.opacity = String(clamp01((progress - (SETTLE_START - 0.03)) / 0.12));
        archRef.current.style.transform = `translate3d(0, ${lerp(18, 0, settle)}px, 0) scale(${lerp(
          0.94,
          1,
          settle,
        )})`;
      }
      if (stepRef.current) {
        stepRef.current.style.opacity = String(clamp01((progress - SETTLE_START - 0.02) / 0.08));
        stepRef.current.style.transform = `translate3d(0, ${lerp(22, 0, settle)}px, 0)`;
      }
      if (markRef.current) {
        const land = desk ? 1 : clamp01((progress - MARK_START) / (MARK_END - MARK_START));
        markRef.current.style.opacity = String(land);
        markRef.current.style.transform = `translate3d(0, ${lerp(12, 0, land)}px, 0) scale(${lerp(
          0.92,
          1,
          land,
        )})`;
      }
      if (glowRef.current) {
        glowRef.current.style.opacity = String(
          lerp(0.35, 1, Math.max(open * 0.6, land0(progress))),
        );
        glowRef.current.style.transform = `scale(${lerp(0.9, 1.1, settle)})`;
      }
      if (lineRef.current) {
        const arrive = desk ? 1 : clamp01((progress - LINE_START) / (1 - LINE_START));
        lineRef.current.style.opacity = String(arrive);
        lineRef.current.style.transform = `translate3d(0, ${lerp(10, 0, arrive)}px, 0)`;
      }
    };

    const land0 = (progress) => clamp01((progress - MARK_START) / (MARK_END - MARK_START));

    const tick = (now) => {
      if (start === null) start = now;
      const progress = clamp01((now - start) / TOTAL_MS);
      held = progress;
      paint(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    if (reduced) {
      paint(1);
      return undefined;
    }

    if (playing) {
      start = held ? performance.now() - held * TOTAL_MS : null;
      frame = requestAnimationFrame(tick);
    } else {
      paint(held);
    }

    return () => cancelAnimationFrame(frame);
  }, [playing, reduced, ready, loaded]);

  if (!ready) return null;

  const heroName = nameOf(heroProduct.name);

  return (
    <section
      aria-label={t('door.label')}
      className={cn('front relative overflow-hidden', reduced && 'is-still')}
    >
      <div className="front-shell mx-auto flex w-full max-w-[1280px] flex-col items-center gap-7 px-4 py-8 max-[900px]:gap-5 max-[560px]:px-3 max-[560px]:py-6 min-[901px]:flex-row min-[901px]:items-center min-[901px]:justify-center min-[901px]:gap-16 min-[901px]:px-10">
        <div
          ref={stageRef}
          className="front-stage relative h-[700px] w-full max-w-[300px] shrink-0 max-[900px]:h-[700px] max-[560px]:h-[690px] min-[901px]:h-[900px] min-[901px]:max-w-[460px]"
        >
          <div className="front-glow pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
            <div
              ref={glowRef}
              className="front-glow-disc h-[520px] w-[420px] rounded-full max-[560px]:h-[440px] max-[560px]:w-[340px] min-[901px]:h-[760px] min-[901px]:w-[620px]"
            />
          </div>

          {/* The door: casing, the leaf that slides away, the pane, the
              timber, the pull. */}
          <div className="pointer-events-none absolute inset-0 grid place-items-center pb-[46px] max-[560px]:pb-[40px] min-[901px]:pb-[40px]">
            <div ref={casingRef} className="flex flex-col items-center gap-3">
              <div
                ref={boardRef}
                className="front-board relative flex items-center justify-center gap-2.5 rounded-[3px] px-6 py-2 max-[560px]:px-5 min-[901px]:px-7 min-[901px]:py-2.5"
              >
                <BrandMark className="h-[19px] w-[19px] max-[560px]:h-[21px] max-[560px]:w-[21px] min-[901px]:h-[24px] min-[901px]:w-[24px]" />
                <span className="front-board-text relative font-head text-[20px] font-extrabold leading-[1.6] max-[560px]:text-[21px] min-[901px]:text-[24px]">
                  دكان
                </span>
              </div>

              <div className="front-casing relative h-[600px] w-[240px] overflow-hidden rounded-t-[10px] p-[10px] max-[560px]:h-[600px] max-[560px]:w-[256px] min-[901px]:h-[780px] min-[901px]:w-[400px] min-[901px]:p-[13px]">
                {/* The shop behind the door: lit niches cut into a warm back
                    wall. This is what the door opens onto and what the camera
                    pushes through. */}
                <div ref={shopRef} className="absolute inset-[10px] max-[560px]:inset-[9px] min-[901px]:inset-[12px]">
                  <div
                    ref={nichesRef}
                    className="front-niche-wall grid h-full w-full grid-cols-3 grid-rows-2 gap-2 max-[560px]:gap-1.5 min-[901px]:gap-3"
                  >
                    {niches.map((entry, index) => (
                      <div
                        key={`${entry.store.slug}-niche-${index}`}
                        className={cn(
                          'front-niche relative overflow-hidden rounded-t-[999px]',
                          index > 2 && 'max-[900px]:hidden',
                        )}
                      >
                        <img
                          src={imageUrl(entry.product.image.url, 'card')}
                          alt={nameOf(entry.product.name)}
                          loading="eager"
                          decoding="async"
                          className="front-niche-photo h-full w-full object-cover"
                        />
                        <div className="front-niche-warm absolute inset-0" aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  ref={leafRef}
                  className="front-leaf relative h-full w-full overflow-hidden rounded-t-[4px]"
                  aria-hidden="true"
                >
                  <div className="front-glass absolute inset-x-0 top-0 h-[54%] overflow-hidden">
                    <div className="front-glass-light absolute inset-0" />
                    <div className="front-glass-reflection absolute inset-0" />
                  </div>
                  <div className="front-timber absolute inset-x-0 bottom-0 top-[54%] overflow-hidden">
                    <div className="front-planks absolute inset-0" />
                    <div className="front-shade absolute inset-0" />
                    <svg
                      viewBox="0 0 112 176"
                      preserveAspectRatio="none"
                      className="front-grain absolute inset-0 h-full w-full"
                    >
                      {GRAIN.map((d) => (
                        <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                      ))}
                    </svg>
                    <div className="front-panel absolute inset-x-[14%] top-[14%] h-[46%] rounded-[2px]" />
                    <div className="front-kick absolute inset-x-0 bottom-0 h-[13%]" />
                    <div className="front-pull absolute end-[10%] top-[56%] flex flex-col items-center">
                      <div className="front-pull-bracket h-[7px] w-[20px] rounded-full" />
                      <div className="front-pull-bar h-[72px] w-[8px] rounded-full max-[560px]:h-[78px]" />
                      <div className="front-pull-bracket h-[7px] w-[20px] rounded-full" />
                    </div>
                  </div>
                  <div className="front-underlight absolute inset-x-0 bottom-0 h-[3px]" />
                </div>
              </div>
            </div>
          </div>

          {/* The settle: the arch, one product, the step. */}
          <div
            ref={archRef}
            className="pointer-events-none absolute inset-x-0 bottom-[64px] top-[64px] grid place-items-center opacity-0"
          >
            <div className="front-arch relative h-full w-full max-h-[520px] max-w-[300px] min-[901px]:max-h-[640px] min-[901px]:max-w-[360px]">
              <div className="front-arch-opening relative h-full w-full overflow-hidden rounded-t-full border-[3px] border-gold/60 bg-ink2">
                <div className="front-glass-light absolute inset-0" aria-hidden="true" />
                <img
                  src={imageUrl(heroProduct.image.url, 'hero')}
                  alt={heroName}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="front-arch-wash" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div ref={stepRef} className="front-step absolute inset-x-0 bottom-[42px] opacity-0" aria-hidden="true">
            <div className="mx-auto w-[330px] max-[900px]:w-[360px] min-[901px]:w-[440px]">
              <div className="front-step-top h-[9px] rounded-t-[5px]" />
              <div className="front-step-front h-[16px] rounded-b-[4px] max-[560px]:h-[13px]" />
            </div>
          </div>
        </div>

        {/* The mark and the line: beside the door on a desk, under it on a
            phone, on one baseline either way. */}
        <div className="front-copy flex w-full max-w-[520px] flex-col items-center gap-3 text-center min-[901px]:items-start min-[901px]:text-start">
          <div ref={markRef} className="flex items-center gap-2.5 opacity-0 min-[901px]:gap-3">
            <BrandMark className="h-[30px] w-[30px] min-[901px]:h-[40px] min-[901px]:w-[40px]" />
            <span className="front-wordmark font-head text-[22px] font-extrabold leading-none min-[901px]:text-[30px]">
              دكان
            </span>
          </div>
          <p
            ref={lineRef}
            className="front-line max-w-[420px] font-head text-[22px] font-extrabold leading-[1.5] opacity-0 max-[560px]:text-[19px] min-[901px]:max-w-[460px] min-[901px]:text-[30px]"
          >
            {line}
          </p>
        </div>
      </div>
    </section>
  );
}
