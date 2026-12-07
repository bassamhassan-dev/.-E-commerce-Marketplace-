import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';

/**
 * الباب: the shop door, and the thing it brings you.
 *
 * One arch, cut into the dark, with a real shop's name over it. Behind it is
 * the shop's interior and one real product, clipped by the arch itself, so the
 * arch frames the thing instead of the thing sitting on top of the arch. The
 * leaves part, the arch settles onto a step with real thickness, the mark
 * lands, then the line.
 *
 * That is the journey the shop actually performs: you see it, you find it, it
 * reaches your door. No van, no box, no map: a product standing in an arch on a
 * doorstep is the whole statement.
 *
 * One aperture, always lit, always holding something. A street of shopfronts
 * needs width to read as a street and a phone has none, so this is a single
 * door that is legible at any width.
 *
 * Everything is transform and opacity on a handful of nodes. The loop stops
 * when the block is off screen. Under prefers-reduced-motion it is one
 * composed still: the product in the arch on its step, the mark and the line.
 *
 * The shop and the product are the API's. A shop with no product to stand in
 * its doorway never reaches this component.
 */

const TOTAL_MS = 6800;

/* The beats, as fractions of the whole move. */
const OPEN_START = 0.08;
const OPEN_END = 0.26;
/* The door stands open with the shop's product lit inside it before the arch
   settles. Without this beat the doorway is only ever empty. */
const SETTLE_START = 0.4;
const SETTLE_END = 0.68;
const STEP_START = 0.68;
const STEP_END = 0.82;
const MARK_START = 0.82;
const MARK_END = 0.9;
const LINE_START = 0.9;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
/** Ease in and out, so nothing starts or stops dead. */
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** A beat inside the whole move, eased. */
const beat = (progress, start, end) => ease(clamp01((progress - start) / (end - start)));

export function ShopPortal({ doors = [], line }) {
  const reduced = useReducedMotion();
  const door = doors[Math.floor(doors.length / 2)];
  const product = door ? door.product : null;
  const imageUrl = product ? product.image.url : null;

  const stageRef = useRef(null);
  const glowRef = useRef(null);
  const archRef = useRef(null);
  const goodsRef = useRef(null);
  const leavesRef = useRef(null);
  const stepRef = useRef(null);
  const lockupRef = useRef(null);
  const lineRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const ready = Boolean(door && product && line);

  /* Nothing moves until the product's photo is decoded: a door that opens on
     an empty interior is worse than a door that opens a moment late. */
  useEffect(() => {
    if (!imageUrl) return undefined;
    let alive = true;
    const done = () => {
      if (alive) setLoaded(true);
    };
    const preload = new Image();
    preload.onload = done;
    preload.onerror = done;
    preload.src = imageUrl;
    if (preload.complete && preload.naturalWidth) done();
    return () => {
      alive = false;
      preload.onload = null;
      preload.onerror = null;
    };
  }, [imageUrl]);

  /* Runs only while the block is on screen: a phone should not animate
     something nobody is looking at. */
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
      const open = beat(progress, OPEN_START, OPEN_END);
      const settle = beat(progress, SETTLE_START, SETTLE_END);
      const step = beat(progress, STEP_START, STEP_END);

      /* The light coming out of the shop: up as the leaves part, blooming as
         the arch settles. */
      if (glowRef.current) {
        glowRef.current.style.opacity = String(0.3 + 0.7 * open);
        glowRef.current.style.transform = `scale(${lerp(0.86, 1.08, Math.max(open, settle))})`;
      }

      /* The arch: the shop's door, and the house door it becomes. */
      if (archRef.current) {
        archRef.current.style.transform = `translate3d(0, ${lerp(14, 0, settle)}px, 0) scale(${lerp(
          0.94,
          1,
          settle,
        )})`;
        archRef.current.style.opacity = String(lerp(0.92, 1, settle));
      }

      /* The product inside the arch, seen through its opening. */
      if (goodsRef.current) {
        goodsRef.current.style.transform = `scale(${lerp(1, 1.08, Math.max(open * 0.4, settle))})`;
      }

      if (leavesRef.current) {
        leavesRef.current.style.setProperty('--open', String(open));
      }

      /* The doorstep: a surface with thickness, rising under the arch. */
      if (stepRef.current) {
        stepRef.current.style.opacity = String(clamp01((progress - STEP_START) / 0.06));
        stepRef.current.style.transform = `translate3d(0, ${lerp(26, 0, step)}px, 0)`;
      }

      if (lockupRef.current) {
        const land = clamp01((progress - MARK_START) / (MARK_END - MARK_START));
        lockupRef.current.style.opacity = String(land);
        lockupRef.current.style.transform = `translate3d(0, ${lerp(10, 0, land)}px, 0)`;
      }

      if (lineRef.current) {
        const arriveLine = clamp01((progress - LINE_START) / (1 - LINE_START));
        lineRef.current.style.opacity = String(arriveLine);
        lineRef.current.style.transform = `translate3d(0, ${lerp(8, 0, arriveLine)}px, 0)`;
      }
    };

    const tick = (now) => {
      if (start === null) start = now;
      const progress = clamp01((now - start) / TOTAL_MS);
      held = progress;
      paint(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    if (reduced) {
      // The still composition: the product in the arch on its step, the mark
      // and the line. Nothing travels.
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

  const productName = product.name.ar || product.name.en;

  return (
    <section
      aria-label="باب دكان"
      className={cn('portal relative overflow-hidden py-6 max-[560px]:py-5', reduced && 'is-still')}
    >
      <div
        ref={stageRef}
        className="portal-stage relative mx-auto h-[380px] w-full max-w-[1240px] max-[900px]:h-[320px] max-[560px]:h-[268px]"
      >
        <div className="portal-ground absolute inset-x-0 bottom-0 h-px bg-ink-line" aria-hidden="true" />

        {/* The light coming out of the shop, before anything else is in frame. */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center pb-16" aria-hidden="true">
          <div
            ref={glowRef}
            className="portal-glow h-[460px] w-[520px] rounded-full opacity-0 max-[900px]:h-[380px] max-[900px]:w-[400px] max-[560px]:h-[300px] max-[560px]:w-[300px]"
          />
        </div>

        {/* The arch, with the product clipped by its opening. */}
        <div
          ref={archRef}
          className="pointer-events-none absolute inset-0 grid place-items-center pb-[62px] max-[560px]:pb-[52px]"
        >
          <div className="flex flex-col items-center gap-2">
            {/* The shop's own name, over its own door: a door with no name is
                just a shape. */}
            <div className="portal-sign max-w-[420px] truncate rounded-sm px-2.5 text-center font-head text-[13px] font-extrabold leading-[1.6] text-gold max-[900px]:text-[12px] max-[560px]:max-w-[240px] max-[560px]:text-[10.5px]">
              {door.store.name}
            </div>

            <div className="portal-opening relative h-[320px] w-[470px] overflow-hidden rounded-t-full border-[3px] border-gold/60 bg-ink2 max-[900px]:h-[248px] max-[900px]:w-[350px] max-[560px]:h-[200px] max-[560px]:w-[250px]">
            {/* The interior behind the product: a warm dark, never the stage's
                own black, so the arch reads as an opening and not a shape. */}
            <div className="portal-interior absolute inset-0" aria-hidden="true" />

            <div ref={goodsRef} className="portal-goods absolute inset-0">
              <img
                src={product.image.url}
                alt={productName}
                loading="eager"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            {/* The leaves, sliding apart on the opening's own --open value. */}
            <div ref={leavesRef} className="absolute inset-0 overflow-hidden">
              <div className="portal-leaf portal-leaf--start absolute inset-y-0 start-0 w-1/2 border-e border-gold/30 bg-ink2" />
              <div className="portal-leaf portal-leaf--end absolute inset-y-0 end-0 w-1/2 border-s border-gold/30 bg-ink2" />
            </div>

            {/* The threshold inside the opening, so the product stands on
                something rather than floating in a window. */}
            <div
              className="absolute inset-x-0 bottom-0 h-[26px] bg-[linear-gradient(180deg,rgba(15,30,27,0)_0%,rgba(15,30,27,0.72)_58%,rgba(15,30,27,0.95)_100%)]"
              aria-hidden="true"
            />
            </div>
          </div>
        </div>

        {/* The doorstep: a surface with a top face and a front face. */}
        <div
          ref={stepRef}
          className="portal-step absolute inset-x-0 bottom-[52px] opacity-0 max-[560px]:bottom-[46px]"
          aria-hidden="true"
        >
          <div className="mx-auto w-[490px] max-[900px]:w-[366px] max-[560px]:w-[264px]">
            <div className="portal-step-top h-[9px] rounded-t-[5px]" />
            <div className="portal-step-front h-[16px] rounded-b-[4px] border-t border-gold/25 max-[560px]:h-[13px]" />
          </div>
        </div>

        <div
          ref={lockupRef}
          className="portal-lockup absolute inset-x-0 bottom-1 flex items-center justify-center gap-2 opacity-0"
        >
          <BrandMark className="h-[26px] w-[26px]" />
          <span className="portal-wordmark font-head text-[18px] font-extrabold leading-none">دكان</span>
        </div>
      </div>

      {/* The line sits under the mark, never beside it. */}
      <p
        ref={lineRef}
        className="portal-line relative mx-auto mt-3 max-w-[560px] px-5 text-center font-head text-[24px] font-extrabold leading-[1.5] opacity-0 max-[900px]:text-[21px] max-[560px]:text-[18px]"
      >
        {line}
      </p>
    </section>
  );
}
