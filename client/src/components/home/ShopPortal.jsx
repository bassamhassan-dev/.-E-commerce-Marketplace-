import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';

/**
 * الباب: the shop door, and the thing it brings you.
 *
 * One lit doorway in the dark, carrying a real shop's name over it and a real
 * product behind its leaves. The leaves slide apart, the product comes through
 * the doorway toward the viewer, the doorway recedes behind it, the ground
 * line rises into a doorstep, the arch closes as the house door, the mark
 * lands, then the line.
 *
 * That is the journey the shop actually performs: you see it, you find it, it
 * reaches your door. No van, no box, no map: a product on a step under an arch
 * is the whole statement.
 *
 * One aperture, always lit, always holding something. That is deliberate: a
 * street of shopfronts needs width to read as a street, and a phone has none,
 * so the frame holds a single door that is legible at any width instead of a
 * row of doors that has to be cropped.
 *
 * Everything is transform and opacity on a handful of nodes. The loop stops
 * when the block is off screen. Under prefers-reduced-motion it is one
 * composed still: the product on the doorstep under the arch, the mark and the
 * line, no travel.
 *
 * The shop and the product are the API's. A shop with no product to stand in
 * its doorway never reaches this component.
 */

const TOTAL_MS = 6800;

/* The beats, as fractions of the whole move. */
const OPEN_START = 0.08;
const OPEN_END = 0.26;
/* The door stands open with the shop's product lit inside it before the
   product leaves. Without this beat the doorway is only ever empty. */
const LEAVE_START = 0.4;
const LEAVE_END = 0.68;
const ARRIVE_START = 0.68;
const ARRIVE_END = 0.82;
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
  const frameRef = useRef(null);
  const goodsRef = useRef(null);
  const heroRef = useRef(null);
  const stepRef = useRef(null);
  const archRef = useRef(null);
  const lockupRef = useRef(null);
  const lineRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const ready = Boolean(door && product && line);

  /* The move does not start until the product's photo is decoded: a door that
     opens on an empty interior is worse than a door that opens a moment late. */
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
    if (!ready) return undefined;
    if (!loaded) return undefined;

    let frame = 0;
    let start = null;
    let held = 0;

    const paint = (progress) => {
      const open = beat(progress, OPEN_START, OPEN_END);
      const leave = beat(progress, LEAVE_START, LEAVE_END);
      const arrive = beat(progress, ARRIVE_START, ARRIVE_END);

      /* The light behind the door: it comes up as the leaves part and it stays
         up, so the frame is never a hole. */
      if (glowRef.current) {
        glowRef.current.style.opacity = String((0.22 + 0.78 * open) * lerp(1, 0.45, leave));
        glowRef.current.style.transform = `scale(${lerp(0.88, 1.06, open)})`;
      }

      /* The door: it opens on its own leaves, then gives the frame to the
         thing that came out of it. */
      if (frameRef.current) {
        frameRef.current.style.setProperty('--open', String(open));
        frameRef.current.style.opacity = String(lerp(1, 0.38, leave));
        frameRef.current.style.transform = `translate3d(0, ${lerp(0, 10, leave)}px, 0) scale(${lerp(
          1,
          0.82,
          leave,
        )})`;
      }

      /* The product inside the doorway gives way to the same product, larger,
         in front of it. */
      if (goodsRef.current) {
        goodsRef.current.style.opacity = String(1 - clamp01((progress - LEAVE_START) / 0.06));
        goodsRef.current.style.transform = `scale(${lerp(1, 1.04, open)})`;
      }

      if (heroRef.current) {
        const show = clamp01((progress - LEAVE_START) / 0.06);
        heroRef.current.style.opacity = String(show);
        heroRef.current.style.transform = `translate3d(0, ${lerp(8, -8, leave)}px, 0) scale(${lerp(
          0.78,
          1,
          leave,
        )})`;
      }

      /* The doorstep rises out of the ground line. */
      if (stepRef.current) {
        stepRef.current.style.opacity = String(clamp01((progress - ARRIVE_START) / 0.08));
        stepRef.current.style.transform = `translate3d(0, ${lerp(20, 0, arrive)}px, 0)`;
      }

      /* The house door: the shop's own arch, closing behind the product. */
      if (archRef.current) {
        archRef.current.style.opacity = String(clamp01((progress - ARRIVE_START - 0.02) / 0.1));
        archRef.current.style.transform = `scale(${lerp(0.92, 1, arrive)})`;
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
      // The still composition: the product already at the door, the arch, the
      // mark and the line. Nothing travels.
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
      className={cn('portal relative overflow-hidden bg-ink py-8 max-[560px]:py-6', reduced && 'is-still')}
    >
      <div
        ref={stageRef}
        className="portal-stage relative mx-auto h-[320px] w-full max-w-[1240px] max-[900px]:h-[300px] max-[560px]:h-[280px]"
      >
        <div className="portal-ground absolute inset-x-0 bottom-0 h-px bg-ink-line" aria-hidden="true" />

        {/* The light coming out of the shop, before anything else is in frame. */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center pb-6" aria-hidden="true">
          <div
            ref={glowRef}
            className="portal-glow h-[380px] w-[420px] rounded-full opacity-0 max-[560px]:h-[300px] max-[560px]:w-[300px]"
          />
        </div>

        {/* The house door, closing behind the product. */}
        <div
          ref={archRef}
          className="pointer-events-none absolute inset-x-0 bottom-[52px] grid place-items-center opacity-0 max-[560px]:bottom-[48px]"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 300 200"
            fill="none"
            className="h-[210px] w-[300px] max-[560px]:h-[175px] max-[560px]:w-[250px]"
          >
            <path
              d="M30 200 V120 A120 120 0 0 1 270 120 V200"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              className="text-gold"
            />
          </svg>
        </div>

        {/* The shop door itself. */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div ref={frameRef} className="portal-frame flex flex-col items-center gap-2">
            <div className="portal-sign max-w-[220px] truncate rounded-sm px-2 text-center font-head text-[12px] font-extrabold leading-[1.6] text-gold max-[560px]:text-[10.5px]">
              {door.store.name}
            </div>

            <div
              ref={goodsRef}
              role="img"
              aria-label={productName}
              className="portal-door portal-goods relative h-[260px] w-[224px] overflow-hidden rounded-t-[18px] border border-gold/30 bg-ink2 bg-cover bg-center max-[560px]:h-[196px] max-[560px]:w-[170px] max-[560px]:rounded-t-[14px]"
              style={{ backgroundImage: `url(${product.image.url})` }}
            >
              <div className="absolute inset-0 overflow-hidden">
                <div className="portal-leaf portal-leaf--start absolute inset-y-0 start-0 w-1/2 border-e border-gold/25 bg-ink2" />
                <div className="portal-leaf portal-leaf--end absolute inset-y-0 end-0 w-1/2 border-s border-gold/25 bg-ink2" />
              </div>
            </div>
          </div>
        </div>

        {/* The same product, out of the doorway, on its way to the viewer. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[56px] grid place-items-center">
          <div ref={heroRef} className="portal-hero opacity-0">
            <img
              src={product.image.url}
              alt=""
              aria-hidden="true"
              className="h-[240px] w-[240px] rounded-[18px] object-cover shadow-[0_22px_50px_rgba(0,0,0,0.55)] max-[560px]:h-[168px] max-[560px]:w-[168px] max-[560px]:rounded-[14px]"
            />
          </div>
        </div>

        {/* The doorstep the product arrives at. */}
        <div ref={stepRef} className="portal-step absolute inset-x-0 bottom-[44px] opacity-0" aria-hidden="true">
          <div className="mx-auto h-[10px] w-[240px] rounded-t-[6px] bg-gold/70 max-[560px]:w-[180px]" />
          <div className="mx-auto h-[3px] w-[280px] rounded-pill bg-ink-line max-[560px]:w-[210px]" />
        </div>

        <div
          ref={lockupRef}
          className="portal-lockup absolute inset-x-0 bottom-1 flex items-center justify-center gap-2 opacity-0"
        >
          <BrandMark className="h-[26px] w-[26px]" />
          <span className="font-head text-[18px] font-extrabold leading-none text-white">دكان</span>
        </div>
      </div>

      {/* The line sits under the mark, never beside it. */}
      <p
        ref={lineRef}
        className="portal-line relative mx-auto mt-4 max-w-[560px] px-5 text-center font-head text-[24px] font-extrabold leading-[1.5] text-paper opacity-0 max-[900px]:text-[21px] max-[560px]:text-[18px]"
      >
        {line}
      </p>
    </section>
  );
}
