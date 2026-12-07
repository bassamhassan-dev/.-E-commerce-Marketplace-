import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';

/**
 * الباب: a wooden shop door, shut.
 *
 * The name is دكان, so the first thing on the page is a shop door: a painted
 * timber leaf in its frame, a brass handle, a sign board over it carrying a
 * real shop's name, and the step under it. Drawn, not photographed: every
 * grain line here is a gradient or an SVG stroke, so it stays sharp at 390 and
 * costs no request.
 *
 * This is beat one of the section. What is behind the door comes next.
 */

const GRAIN = [
  'M8 6 C 26 22, 20 46, 34 62 S 30 96, 44 112',
  'M30 4 C 48 26, 40 52, 56 70 S 50 104, 64 120',
  'M52 8 C 70 28, 62 50, 78 68 S 72 100, 86 116',
  'M74 6 C 92 24, 84 48, 100 66 S 94 102, 108 118',
];

export function ShopFront({ doors = [], line }) {
  const reduced = useReducedMotion();
  const door = doors[Math.floor(doors.length / 2)];
  const ready = Boolean(door && line);

  if (!ready) return null;

  return (
    <section
      aria-label="باب دكان"
      className={cn('front relative overflow-hidden py-8 max-[560px]:py-6', reduced && 'is-still')}
    >
      <div className="front-stage relative mx-auto h-[420px] w-full max-w-[1240px] max-[900px]:h-[380px] max-[560px]:h-[330px]">
        <div className="front-ground absolute inset-x-0 bottom-0 h-px" aria-hidden="true" />

        <div className="pointer-events-none absolute inset-0 grid place-items-center pb-10" aria-hidden="true">
          <div className="front-glow h-[420px] w-[520px] rounded-full max-[900px]:h-[360px] max-[900px]:w-[420px] max-[560px]:h-[280px] max-[560px]:w-[300px]" />
        </div>

        <div className="pointer-events-none absolute inset-0 grid place-items-center pb-[54px] max-[560px]:pb-[46px]">
          <div className="flex flex-col items-center gap-2.5">
            {/* The sign over the door. */}
            <div className="front-sign relative flex items-center gap-2 rounded-sm px-3 py-1">
              <span className="font-head text-[13px] font-extrabold leading-[1.6] text-gold max-[560px]:text-[11px]">
                {door.store.name}
              </span>
            </div>

            {/* The door: casing, leaf, planks, grain, handle. */}
            <div className="front-casing relative h-[286px] w-[212px] rounded-t-[6px] p-[9px] max-[900px]:h-[254px] max-[900px]:w-[192px] max-[560px]:h-[214px] max-[560px]:w-[160px] max-[560px]:p-[7px]">
              <div className="front-leaf relative h-full w-full overflow-hidden rounded-t-[3px]">
                {/* Planks: four vertical boards with a dark seam between. */}
                <div className="front-planks absolute inset-0" aria-hidden="true" />
                <div className="front-shade absolute inset-0" aria-hidden="true" />

                {/* Grain: drawn, so it never blurs and never repeats. */}
                <svg
                  viewBox="0 0 112 124"
                  preserveAspectRatio="none"
                  className="front-grain absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  {GRAIN.map((d) => (
                    <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" />
                  ))}
                </svg>

                {/* Panels: the two recessed boards that say shop door, not plank fence. */}
                <div className="front-panel absolute inset-x-[16%] top-[12%] h-[34%] rounded-[2px]" aria-hidden="true" />
                <div className="front-panel absolute inset-x-[16%] bottom-[12%] h-[38%] rounded-[2px]" aria-hidden="true" />

                {/* The brass handle, on the hinge-far side. */}
                <div className="front-handle absolute end-[9%] top-[46%] flex flex-col items-center gap-1.5">
                  <div className="front-handle-plate h-[26px] w-[7px] rounded-full max-[560px]:h-[20px]" />
                  <div className="front-handle-knob h-[9px] w-[9px] rounded-full max-[560px]:h-[7px] max-[560px]:w-[7px]" />
                </div>

                {/* The light under the leaf: what is inside, waiting. */}
                <div className="front-underlight absolute inset-x-0 bottom-0 h-[3px]" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        {/* The step: the same surface the ending will land on. */}
        <div className="front-step absolute inset-x-0 bottom-[38px] max-[560px]:bottom-[32px]" aria-hidden="true">
          <div className="mx-auto w-[300px] max-[900px]:w-[272px] max-[560px]:w-[216px]">
            <div className="front-step-top h-[8px] rounded-t-[5px]" />
            <div className="front-step-front h-[14px] rounded-b-[4px] max-[560px]:h-[12px]" />
          </div>
        </div>

        <div className="front-lockup absolute inset-x-0 bottom-1 flex items-center justify-center gap-2">
          <BrandMark className="h-[24px] w-[24px]" />
          <span className="front-wordmark font-head text-[17px] font-extrabold leading-none">دكان</span>
        </div>
      </div>

      <p className="front-line relative mx-auto mt-3 max-w-[560px] px-5 text-center font-head text-[24px] font-extrabold leading-[1.5] max-[900px]:text-[21px] max-[560px]:text-[18px]">
        {line}
      </p>
    </section>
  );
}
