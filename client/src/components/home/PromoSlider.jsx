import { useCallback, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';

import { PROMO_CARDS } from '../../data/promos';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { cn } from '../../lib/utils';
import { Reveal } from '../Reveal';

/**
 * The promo rail: one row of tall cards that moves sideways.
 *
 * Three ways to move, because a rail that only answers to a mouse arrow is a
 * rail half the visitors cannot use:
 *  - the chevron button, which advances one card and starts over at the end;
 *  - drag with a finger or the mouse, with the click on a card suppressed once
 *    the pointer has actually travelled;
 *  - the keyboard: the rail is focusable and the arrow keys move it, in the
 *    direction the language reads.
 * Every one of them respects prefers-reduced-motion by jumping instead of
 * gliding.
 */
/* Fixed colours, not theme tokens: these panels sit on top of photographs, so
   they must look the same in both themes. A token like bg-paper flips to the
   dark palette at night and would put ink text on a dark band. */
const TONES = {
  ink: {
    panel: 'bg-[#0F1E1B]',
    body: 'text-white',
    sub: 'text-[#C9D2DE]',
    kicker: 'text-[#EAA634]',
  },
  ink2: {
    panel: 'bg-[#1F3733]',
    body: 'text-white',
    sub: 'text-[#CBD6D2]',
    kicker: 'text-[#EAA634]',
  },
  gold: {
    panel: 'bg-[#EAA634]',
    body: 'text-[#0F1E1B]',
    sub: 'text-[#2C3A35]',
    kicker: 'text-[#1F3733]',
  },
  paper: {
    panel: 'bg-[#F7F3EA]',
    body: 'text-[#0F1E1B]',
    sub: 'text-[#33423C]',
    kicker: 'text-[#17614B]',
  },
  link: {
    panel: 'bg-[#17614B]',
    body: 'text-white',
    sub: 'text-[#DCEBE5]',
    kicker: 'text-[#F2CE8C]',
  },
};

function PromoCard({ card, onPick }) {
  const tone = TONES[card.tone] || TONES.ink;
  return (
    <a
      data-card
      href="#grid"
      onClick={(event) => {
        if (!card.category) return;
        event.preventDefault();
        onPick(card.category);
      }}
      className="group/card flex h-full w-[268px] shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-line bg-surface max-[900px]:w-[232px] max-[560px]:w-[76vw]"
    >
      <span className="relative block min-h-0 flex-1 overflow-hidden bg-surface2">
        <img
          src={card.image}
          alt={card.alt}
          loading="lazy"
          width={540}
          height={740}
          className="h-full w-full object-cover transition-transform duration-[680ms] ease-out-soft group-hover/card:scale-[1.06]"
        />
      </span>
      <span className={cn('flex flex-col gap-1.5 p-4 max-[560px]:p-3.5', tone.panel)}>
        <small className={cn('text-[11.5px] font-extrabold tracking-[0.04em]', tone.kicker)}>
          {card.kicker}
        </small>
        <strong
          className={cn(
            'font-head text-[21px] font-extrabold leading-[1.22] max-[900px]:text-[19px]',
            tone.body,
          )}
        >
          {card.title}
        </strong>
        <span className={cn('text-[12.5px] leading-relaxed', tone.sub)}>{card.sub}</span>
        {card.offer ? (
          <span className="mt-1 flex items-baseline justify-between gap-2 rounded-sm bg-[#F7F3EA] px-2.5 py-1.5">
            <small className="text-[11px] font-bold text-[#4A5A54]">{card.offer.label}</small>
            <strong className="font-head text-[14px] font-extrabold text-[#0F1E1B]">
              {card.offer.value}
            </strong>
          </span>
        ) : null}
      </span>
    </a>
  );
}

export function PromoSlider({ cards = PROMO_CARDS, onPick }) {
  const railRef = useRef(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: 0 });
  const reduced = useReducedMotion();

  const behaviour = reduced ? 'auto' : 'smooth';

  const step = useCallback(
    (direction) => {
      const rail = railRef.current;
      if (!rail) return;
      const card = rail.querySelector('[data-card]');
      const cardWidth = card ? card.offsetWidth + 16 : rail.clientWidth * 0.8;
      const rtl = getComputedStyle(rail).direction === 'rtl';
      const max = rail.scrollWidth - rail.clientWidth;
      const position = Math.abs(rail.scrollLeft);
      const atEnd = position >= max - 8;

      if (atEnd) {
        rail.scrollTo({ left: 0, behavior: behaviour });
        return;
      }
      rail.scrollBy({ left: (rtl ? -1 : 1) * cardWidth * direction, behavior: behaviour });
    },
    [behaviour],
  );

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rail = railRef.current;
    drag.current = { active: true, startX: event.clientX, startScroll: rail.scrollLeft, moved: 0 };
    rail.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    const state = drag.current;
    if (!state.active) return;
    const rail = railRef.current;
    const dx = event.clientX - state.startX;
    state.moved = Math.max(state.moved, Math.abs(dx));
    if (state.moved < 5) return;
    const rtl = getComputedStyle(rail).direction === 'rtl';
    rail.scrollLeft = state.startScroll + (rtl ? dx : -dx);
  }

  function onPointerUp(event) {
    const rail = railRef.current;
    if (drag.current.active && rail.hasPointerCapture(event.pointerId))
      rail.releasePointerCapture(event.pointerId);
    drag.current.active = false;
  }

  function onClickCapture(event) {
    if (drag.current.moved > 6) {
      event.preventDefault();
      event.stopPropagation();
    }
    drag.current.moved = 0;
  }

  function onKeyDown(event) {
    const rail = railRef.current;
    if (!rail) return;
    const rtl = getComputedStyle(rail).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';

    if (event.key === forward) {
      event.preventDefault();
      step(1);
    } else if (event.key === back) {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      rail.scrollTo({ left: 0, behavior: behaviour });
    } else if (event.key === 'End') {
      event.preventDefault();
      rail.scrollTo({ left: rtl ? -rail.scrollWidth : rail.scrollWidth, behavior: behaviour });
    }
  }

  return (
    <section
      aria-labelledby="promo-title"
      className="mx-auto w-full max-w-[1280px] px-5 py-9 max-[560px]:px-3.5"
    >
      <Reveal className="mb-4 flex items-end justify-between gap-4">
        <div>
          <small className="text-[11.5px] font-extrabold tracking-[0.05em] text-link-text">
            عروض واختيارات
          </small>
          <h2
            id="promo-title"
            className="mt-1 font-head text-[23px] font-extrabold text-body max-[560px]:text-[20px]"
          >
            حاجات تستاهل تشوفها
          </h2>
        </div>
      </Reveal>

      <div className="relative">
        <ul
          ref={railRef}
          tabIndex={0}
          role="list"
          aria-label="كروت العروض، استخدم أسهم الكيبورد أو اسحب"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={onClickCapture}
          onKeyDown={onKeyDown}
          className={cn(
            'flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1 outline-none',
            'cursor-grab active:cursor-grabbing',
            '[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            'focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
            '[&>li]:h-[430px] max-[900px]:[&>li]:h-[400px] max-[560px]:[&>li]:h-[350px]',
          )}
          style={{ scrollBehavior: reduced ? 'auto' : undefined }}
        >
          {cards.map((card) => (
            <li key={card.id} className="shrink-0">
              <PromoCard card={card} onPick={onPick} />
            </li>
          ))}
        </ul>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-0 w-16 bg-[linear-gradient(to_left,var(--color-paper)_18%,transparent)]"
        />

        <button
          type="button"
          onClick={() => step(1)}
          aria-label="كروت أكتر"
          className="absolute end-0 top-[38%] z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-gold text-ink shadow-3 transition-all duration-200 ease-out-soft hover:bg-gold-strong hover:shadow-gold active:scale-95 max-[560px]:h-9 max-[560px]:w-9"
        >
          <ChevronLeft
            className="h-5 w-5 max-[560px]:h-4 max-[560px]:w-4"
            strokeWidth={2.4}
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  );
}
