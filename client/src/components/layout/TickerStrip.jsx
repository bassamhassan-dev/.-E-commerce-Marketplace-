import { Sparkles } from 'lucide-react';

import { useCopy } from '../../lib/copy';
import { toDigits } from '../../lib/format';
import { cn } from '../../lib/utils';

/**
 * الشريط: a thin sign under the header that says what is new and how much there
 * is of it.
 *
 * It is a sign, not a feed. Every item comes from the API at request time (the
 * newest published products, the count of published products, the count of
 * active shops) and nothing here is an event: no "someone just bought", no
 * visitor count, no stock warning, no timer. A strip that invents activity is
 * the worst version of itself.
 *
 * Thin, gold on ink. It moves because the sign is longer than the screen, and
 * it pauses the moment a pointer is over it. Under prefers-reduced-motion it
 * does not move at all: the same items sit still, and the band keeps its height
 * so nothing on the page shifts when it starts or stops.
 */
export function TickerStrip({ products = [], counts, className }) {
  const t = useCopy();
  const items = [];

  if (counts) {
    items.push({
      key: 'count-products',
      text: t('ticker.products', { count: toDigits(counts.products) }),
    });
    items.push({
      key: 'count-stores',
      text: t('ticker.stores', { count: toDigits(counts.stores) }),
    });
  }

  products.slice(0, 8).forEach((product) => {
    const name = product.name && (product.name.ar || product.name.en);
    if (name) items.push({ key: `p-${product.id}`, text: name, fresh: true });
  });

  /* An empty band, not no band. The strip is one line of the page's layout, and
     a line that arrives late pushes everything under it down. It holds its
     height from the first paint; the items fill it when the catalogue answers. */
  return (
    <div
      aria-label={t('ticker.label')}
      className={cn(
        'ticker relative flex h-[34px] items-center overflow-hidden border-b border-ink-line bg-ink',
        className,
      )}
    >
      <div
        className={cn(
          'ticker-track flex w-max items-center gap-6 whitespace-nowrap',
          items.length === 0 && 'invisible',
        )}
      >
        {/* Two copies, so the pass can travel its own width without a gap. */}
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-center gap-6" aria-hidden={copy === 1 || undefined}>
            {items.map((item) => (
              <span
                key={`${copy}-${item.key}`}
                className="flex items-center gap-2 font-head text-[12.5px] font-bold text-gold"
              >
                <Sparkles
                  className="h-3 w-3 shrink-0 text-gold/70"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                {item.text}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
