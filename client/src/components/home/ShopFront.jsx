import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { BrandMark } from '../BrandMark';

/**
 * الباب: a shopfront door, shut, on its wall.
 *
 * The name is دكان, so the section opens on the thing the name means: a tall,
 * narrow shop door with a glazed top half, warm light behind the glass, a
 * timber leaf below with a mid rail, one panel and a kick plate, a brass pull
 * at the edge, and a framed sign board mounted over it carrying a real shop's
 * name. The wall around it has tone, so it is a shopfront and not a rectangle
 * on black.
 *
 * Wood and glass are drawn: gradients and SVG strokes, so they stay sharp at
 * 390 and cost no request. This is beat one; what is behind the door is beat
 * two.
 */

const GRAIN = [
  'M6 10 C 26 34, 18 62, 32 88 S 26 132, 40 156',
  'M24 6 C 44 32, 34 66, 48 96 S 42 140, 56 164',
  'M42 8 C 62 30, 52 70, 66 100 S 60 146, 74 168',
  'M60 6 C 80 34, 70 68, 84 102 S 78 148, 92 170',
  'M78 10 C 96 36, 88 72, 100 106 S 94 150, 106 172',
];

export function ShopFront({ doors = [], line }) {
  const reduced = useReducedMotion();
  const door = doors[Math.floor(doors.length / 2)];
  const ready = Boolean(door && line);

  if (!ready) return null;

  return (
    <section
      aria-label="باب دكان"
      className={cn('front relative overflow-hidden py-6 max-[560px]:py-5', reduced && 'is-still')}
    >
      <div className="front-stage relative mx-auto w-full max-w-[1240px] h-[740px] max-[900px]:h-[720px] max-[560px]:h-[790px]">
        <div className="front-glow pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
          <div className="h-[640px] w-[680px] rounded-full max-[900px]:h-[600px] max-[900px]:w-[560px] max-[560px]:h-[700px] max-[560px]:w-[420px]" />
        </div>

        <div className="pointer-events-none absolute inset-0 grid place-items-center pb-[46px] max-[560px]:pb-[40px]">
          <div className="flex flex-col items-center gap-3">
            {/* The sign: a board with a frame, a thickness and a shadow,
                mounted over the door. */}
            {/* Our door, so the board carries our name, set the way the mark
                sets it. A customer's name here would tell the visitor they are
                entering that shop. */}
            <div className="front-board relative flex items-center justify-center gap-2.5 rounded-[3px] px-6 py-2 max-[560px]:px-5 max-[560px]:py-2">
              <BrandMark className="h-[19px] w-[19px] max-[560px]:h-[21px] max-[560px]:w-[21px]" />
              <span className="front-board-text relative font-head text-[20px] font-extrabold leading-[1.6] max-[900px]:text-[20px] max-[560px]:text-[21px]">
                دكان
              </span>
            </div>

            {/* The door: casing, glazed top, timber bottom. */}
            <div className="front-casing relative h-[600px] w-[240px] rounded-t-[10px] p-[10px] max-[900px]:h-[600px] max-[900px]:w-[240px] max-[560px]:h-[640px] max-[560px]:w-[256px] max-[560px]:p-[9px]">
              <div className="flex h-full w-full flex-col overflow-hidden rounded-t-[4px]">
                {/* The glazed half: warm light behind, a reflection across it. */}
                <div className="front-glass relative h-[54%] w-full overflow-hidden">
                  <div className="front-glass-light absolute inset-0" aria-hidden="true" />
                  <div className="front-glass-depth absolute inset-0" aria-hidden="true" />
                  <div className="front-glass-reflection absolute inset-0" aria-hidden="true" />
                  {/* What is behind the glass: lit niches, one product each,
                      so the closed door already promises something. Three at
                      phone width, five at desktop. */}
                  <div className="front-niches absolute inset-x-[7%] bottom-[12px] flex items-end justify-center gap-[5px] max-[560px]:bottom-[9px]">
                    {doors.slice(0, 5).map((entry, index) => (
                      <div
                        key={`${entry.store.slug}-niche-${index}`}
                        className={cn(
                          'front-niche relative overflow-hidden rounded-t-full',
                          index > 2 && 'max-[560px]:hidden',
                        )}
                      >
                        <img
                          src={entry.product.image.url}
                          alt=""
                          aria-hidden="true"
                          loading="eager"
                          decoding="async"
                          className="front-niche-photo h-full w-full object-cover"
                        />
                        <div className="front-niche-warm absolute inset-0" aria-hidden="true" />
                      </div>
                    ))}
                  </div>

                  <div className="front-muntin absolute inset-x-0 bottom-0 h-[6px]" aria-hidden="true" />
                </div>

                {/* The timber half. */}
                <div className="front-leaf relative h-[46%] w-full overflow-hidden">
                  <div className="front-planks absolute inset-0" aria-hidden="true" />
                  <div className="front-shade absolute inset-0" aria-hidden="true" />
                  <svg
                    viewBox="0 0 112 176"
                    preserveAspectRatio="none"
                    className="front-grain absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    {GRAIN.map((d) => (
                      <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                    ))}
                  </svg>

                  <div className="front-panel absolute inset-x-[14%] top-[14%] h-[44%] rounded-[2px]" aria-hidden="true" />
                  <div className="front-kick absolute inset-x-0 bottom-0 h-[13%]" aria-hidden="true" />

                  {/* A vertical brass pull at the edge, not a knob. */}
                  <div className="front-pull absolute end-[10%] top-[58%] flex flex-col items-center">
                    <div className="front-pull-bracket h-[7px] w-[20px] rounded-full" />
                    <div className="front-pull-bar h-[72px] w-[8px] rounded-full max-[560px]:h-[78px]" />
                    <div className="front-pull-bracket h-[7px] w-[20px] rounded-full" />
                  </div>
                </div>
              </div>

              {/* The light under the leaf. */}
              <div className="front-underlight absolute inset-x-[8px] bottom-[8px] h-[2px] max-[560px]:inset-x-[6px] max-[560px]:bottom-[6px]" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* The step: the surface the ending will land on. */}
        <div className="front-step absolute inset-x-0 bottom-[34px] max-[560px]:bottom-[28px]" aria-hidden="true">
          <div className="mx-auto w-[380px] max-[900px]:w-[360px] max-[560px]:w-[330px]">
            <div className="front-step-top h-[8px] rounded-t-[5px]" />
            <div className="front-step-front h-[14px] rounded-b-[4px] max-[560px]:h-[12px]" />
          </div>
        </div>

      </div>

      <p className="front-line relative mx-auto mt-3 max-w-[560px] px-5 text-center font-head text-[24px] font-extrabold leading-[1.5] max-[900px]:text-[21px] max-[560px]:text-[18px]">
        {line}
      </p>
    </section>
  );
}
