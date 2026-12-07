import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Clock, Zap } from 'lucide-react';

import { SAMPLE_FLASH } from '../../data/sample';
import { useCountdown } from '../../hooks/useCountdown';
import { ProductCard } from './ProductCard';

/**
 * The deals strip. The countdown is real: its deadline is stored, so a reload
 * continues the same window instead of restarting it. The six products here are
 * sample data — the API has no deals concept yet.
 */
export function FlashDeals({ onOpen }) {
  const { label, iso } = useCountdown();
  const track = useRef(null);

  function scroll(direction) {
    const node = track.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: 'smooth' });
  }

  return (
    <section
      id="flash"
      aria-labelledby="flash-title"
      className="mx-auto mt-6 w-full max-w-[1280px] px-5 max-[560px]:px-3.5"
    >
      <div className="rounded-lg border border-line bg-surface p-[18px] pb-[22px] shadow-2 max-[760px]:p-3.5 max-[760px]:pb-[18px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3.5 max-[760px]:gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="h-[26px] w-1 rounded-[3px] bg-gold" aria-hidden="true" />
            <h2
              id="flash-title"
              className="flex items-center gap-2 text-[19px] font-extrabold max-[760px]:text-[17px]"
            >
              <Zap className="h-5 w-5 fill-gold text-gold" strokeWidth={0} aria-hidden="true" />
              عروض اليوم الخاطفة
            </h2>
          </div>

          <div className="flex items-center gap-3 max-[760px]:w-full max-[760px]:justify-between">
            <p className="inline-flex items-center gap-[7px] rounded-pill bg-danger-tint px-3.5 py-[7px] font-head text-[13.5px] font-extrabold text-danger max-[560px]:px-2.5 max-[560px]:py-1.5 max-[560px]:text-xs">
              <Clock className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              <span>ينتهي خلال:</span>
              <time dateTime={iso} className="tabular-nums tracking-[0.5px]">
                {label}
              </time>
            </p>

            <div className="flex gap-2 max-[560px]:hidden">
              <button
                type="button"
                onClick={() => scroll(1)}
                aria-label="عرض المنتجات السابقة"
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface2 text-body transition-colors hover:border-hover-solid hover:bg-hover-solid hover:text-hover-solid-text"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scroll(-1)}
                aria-label="عرض المزيد من المنتجات"
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface2 text-body transition-colors hover:border-hover-solid hover:bg-hover-solid hover:text-hover-solid-text"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <ul
          ref={track}
          aria-label="منتجات العروض الخاطفة"
          className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5"
        >
          {SAMPLE_FLASH.map((product) => (
            <li
              key={product.id}
              className="w-[calc((100%-60px)/6)] shrink-0 snap-start max-[1024px]:w-[calc((100%-36px)/4)] max-[760px]:w-[44%]"
            >
              <ProductCard product={product} variant="flash" onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
