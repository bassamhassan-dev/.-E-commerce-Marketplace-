import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Zap } from 'lucide-react';

import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useCopy } from '../../lib/copy';
import { nameOf } from '../../lib/format';
import { imageSrcSet, imageUrl } from '../../lib/image';
import { useSiteSettings } from '../../lib/site-settings';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';

const AUTOPLAY_MS = 6500;
const ICONS = { sparkles: Sparkles, zap: Zap };

/**
 * The hero: three stacked slides that crossfade, each with a slow drift on the
 * photograph (Ken Burns) and a staggered copy entrance. Autoplay pauses on
 * hover, on focus, and stops completely under `prefers-reduced-motion`.
 * Arrows, dots, swipe and the arrow keys all move it.
 *
 * The photograph is an `<img>`, not a CSS background: a background image is
 * discovered late, cannot carry a `srcset`, and is the one thing on the page
 * that most needs both. The first slide is the page's largest paint, so it is
 * eager and high priority and the rest wait (`index.html` preloads the first
 * one so its download starts with the HTML instead of after the bundle).
 */
export function HeroSlider() {
  const site = useSiteSettings();
  const t = useCopy();
  const slides = site.banners;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const touchX = useRef(null);
  const total = slides.length;

  useEffect(() => {
    if (reduced || paused) return undefined;
    const id = window.setTimeout(() => setIndex((current) => (current + 1) % total), AUTOPLAY_MS);
    return () => window.clearTimeout(id);
  }, [index, paused, reduced, total]);

  const goTo = (next) => setIndex(((next % total) + total) % total);

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft') goTo(index + 1);
    if (event.key === 'ArrowRight') goTo(index - 1);
  }

  function onTouchStart(event) {
    touchX.current = event.touches[0].clientX;
  }

  function onTouchEnd(event) {
    if (touchX.current === null) return;
    const delta = event.changedTouches[0].clientX - touchX.current;
    if (Math.abs(delta) > 45) goTo(index + (delta > 0 ? -1 : 1));
    touchX.current = null;
  }

  return (
    <section
      id="hero"
      aria-roledescription="carousel"
      aria-label={t('hero.label')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="relative isolate overflow-hidden bg-ink"
    >
      <div className="relative h-[clamp(420px,42vw,560px)] max-[900px]:h-auto max-[900px]:min-h-[440px] max-[560px]:min-h-[420px]">
        {slides.map((slide, slideIndex) => {
          const Icon = ICONS[slide.badge.icon] || Sparkles;
          const active = slideIndex === index;
          return (
            <article
              key={slide.id}
              aria-hidden={active ? 'false' : 'true'}
              className={cn('slide absolute inset-0', active && 'is-active')}
            >
              <img
                src={imageUrl(slide.bg, 'hero')}
                srcSet={imageSrcSet(slide.bg, 'hero')}
                sizes="100vw"
                alt=""
                width={1200}
                height={800}
                loading={slideIndex === 0 ? 'eager' : 'lazy'}
                fetchPriority={slideIndex === 0 ? 'high' : 'auto'}
                decoding="async"
                className="slide-bg absolute inset-0 h-full w-full object-cover object-center"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(70% 90% at 18% 45%, rgba(234,166,52,0.22) 0%, transparent 62%), linear-gradient(270deg, rgba(15,30,27,0.92) 0%, rgba(15,30,27,0.74) 46%, rgba(15,30,27,0.38) 76%, rgba(15,30,27,0.26) 100%)',
                }}
              />
              <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,30,27,0.62)_0%,transparent_42%)]" />

              <div className="relative z-2 mx-auto flex h-full w-full max-w-[1280px] items-center justify-between gap-10 px-5 py-[34px] max-[900px]:gap-4 max-[900px]:py-[22px] max-[900px]:pb-[58px] max-[560px]:flex-col max-[560px]:justify-center max-[560px]:gap-0 max-[560px]:pb-14 max-[560px]:pt-6">
                <div className="slide-copy order-1 max-w-[600px] text-start max-[900px]:min-w-0 max-[900px]:flex-1 max-[900px]:max-w-[560px] max-[900px]:ps-[46px] max-[560px]:px-[22px] max-[560px]:text-center">
                  <span className="inline-flex items-center gap-[7px] rounded-pill border border-gold/45 bg-gold/15 px-3.5 py-1.5 text-[13px] font-bold text-gold backdrop-blur-sm">
                    <Icon
                      className="h-[15px] w-[15px] fill-current"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    {nameOf(slide.badge.text)}
                  </span>

                  <h1 className="mt-4 font-head text-[clamp(30px,3.5vw,52px)] font-extrabold leading-[1.18] tracking-[-0.4px] text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.28)] max-[900px]:text-[clamp(26px,4vw,38px)] max-[560px]:text-[26px]">
                    {nameOf(slide.title.first)}
                    <br />
                    {nameOf(slide.title.secondPre)}
                    <em className="not-italic text-gold">{nameOf(slide.title.secondEm)}</em>
                  </h1>

                  <p className="mt-3.5 max-w-[480px] text-[clamp(14px,1.15vw,17px)] leading-[1.75] text-[#E3E7EE] max-[900px]:text-[13.5px] max-[560px]:mx-auto max-[560px]:max-w-[300px]">
                    {nameOf(slide.sub)}
                  </p>

                  <div className="mt-[26px] flex flex-wrap items-center gap-3 max-[560px]:justify-center">
                    <Button asChild>
                      <a href={slide.cta.href}>
                        {nameOf(slide.cta.label)}
                        <ChevronLeft
                          className="h-[18px] w-[18px]"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                      </a>
                    </Button>
                    {slide.ghost?.label ? (
                      <Button asChild variant="ghost" className="max-[560px]:hidden">
                        <a href={slide.ghost.href}>{nameOf(slide.ghost.label)}</a>
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div
                  className={cn(
                    'slide-card order-2 w-[clamp(200px,22vw,288px)] shrink-0 rounded-lg border border-gold/55 bg-surface/95 p-3 shadow-3 max-[900px]:w-[152px] max-[900px]:p-2 max-[560px]:hidden',
                    !slide.card?.img && 'hidden',
                  )}
                >
                  <span className="block px-1 pb-2 pt-0.5 text-[11.5px] font-bold text-link-text max-[900px]:pb-1.5 max-[900px]:text-[9.5px]">
                    {nameOf(slide.card.tag)}
                  </span>
                  <div className="aspect-square overflow-hidden rounded-md bg-surface2">
                    <img
                      src={imageUrl(slide.card.img, 'tile')}
                      srcSet={imageSrcSet(slide.card.img, 'tile')}
                      sizes="(max-width: 900px) 152px, 288px"
                      alt={nameOf(slide.card.alt)}
                      width={820}
                      height={820}
                      loading={slideIndex === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between px-1 pb-0.5 pt-2.5 font-head text-[13px] font-extrabold text-body max-[900px]:pt-2 max-[900px]:text-[11px]">
                    <span>{nameOf(slide.card.foot)}</span>
                    <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-ink text-gold">
                      <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => goTo(index - 1)}
        aria-label={t('hero.prev')}
        className="absolute start-[18px] top-1/2 z-4 grid h-[46px] w-[46px] -translate-y-1/2 place-items-center rounded-full border border-white/22 bg-ink/42 text-white backdrop-blur-md transition-all duration-300 ease-out-soft hover:scale-105 hover:bg-gold hover:text-ink max-[900px]:start-2 max-[900px]:h-[44px] max-[900px]:w-[44px]"
      >
        <ChevronRight className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => goTo(index + 1)}
        aria-label={t('hero.next')}
        className="absolute end-[18px] top-1/2 z-4 grid h-[46px] w-[46px] -translate-y-1/2 place-items-center rounded-full border border-white/22 bg-ink/42 text-white backdrop-blur-md transition-all duration-300 ease-out-soft hover:scale-105 hover:bg-gold hover:text-ink max-[900px]:end-2 max-[900px]:h-[44px] max-[900px]:w-[44px]"
      >
        <ChevronLeft className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
      </button>

      <div
        role="tablist"
        aria-label={t('hero.pick')}
        className="absolute bottom-[54px] start-1/2 z-4 flex translate-x-1/2 items-center gap-2 rounded-pill bg-ink/42 px-3 py-2 backdrop-blur-md"
      >
        {slides.map((slide, slideIndex) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={slideIndex === index}
            aria-label={t('hero.slide', { n: slideIndex + 1 })}
            onClick={() => goTo(slideIndex)}
            className="grid place-items-center p-2"
          >
            <span
              className={cn(
                'block h-[9px] w-[9px] rounded-pill bg-white/45 transition-all duration-300 ease-out-soft',
                slideIndex === index && 'w-[30px] bg-gold',
              )}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
