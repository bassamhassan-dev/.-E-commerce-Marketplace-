import { BRAND } from '../brand';
import { cn } from '../lib/utils';

/**
 * The mark is the Arabic letter د, taken as outlines from Cairo ExtraBold and
 * normalised into a 32x32 box. It is a letterform, not an icon: one continuous
 * gold stroke whose opening reads as a shop doorway. No smile arc, anywhere.
 */
export function BrandMark({ className, title }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('fill-current text-gold', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : 'true'}
    >
      {title ? <title>{title}</title> : null}
      <g transform="translate(2.92,30.0) scale(0.056,-0.056)">
        <path d="M40 0V71H413L349 14V232Q349 306 332 349Q315 392 276.5 410.5Q238 429 173 429H92V500H173Q253 500 310 475Q367 450 397 391.5Q427 333 427 232V0Z" />
      </g>
    </svg>
  );
}

/** Mark + wordmark: دكان, with DOKKAN set in Archivo underneath. */
export function BrandLockup({ size = 'md', tone = 'light' }) {
  const markSize =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-[34px] w-[34px]' : 'h-[30px] w-[30px]';
  const nameSize = size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[19px]' : 'text-[18px]';

  return (
    <span className="flex flex-col items-center gap-px">
      <BrandMark className={cn(markSize, 'transition-transform duration-300 ease-out-soft')} />
      <span className="flex flex-col items-center">
        <span
          className={cn(
            'font-head font-extrabold leading-none tracking-[0.2px]',
            nameSize,
            tone === 'light' ? 'text-white' : 'text-body',
          )}
        >
          {BRAND.name}
        </span>
        <span className="mt-1 font-latin text-[8px] font-semibold uppercase leading-none tracking-[0.38em] text-gold [text-indent:0.38em]">
          {BRAND.latin}
        </span>
      </span>
    </span>
  );
}
