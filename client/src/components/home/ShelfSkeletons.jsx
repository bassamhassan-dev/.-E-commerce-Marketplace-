import { useCopy } from '../../lib/copy';

/**
 * The shelves' place, before the shelves.
 *
 * The shelves come from one merchandising read. Until it lands the page used to
 * render nothing at all here, so the homepage was a hero, a door, and then a
 * blank run that filled in seconds later: the sections looked missing rather
 * than loading. These hold the same space the shelves will take, in the same
 * shapes, so the page is complete on first paint and nothing jumps.
 */
function Bar({ className }) {
  return <span className={`block rounded-[4px] bg-line ${className}`} aria-hidden="true" />;
}

function CardPlaceholder() {
  return (
    <li className="w-[calc((100%-60px)/6)] shrink-0 max-[1024px]:w-[calc((100%-36px)/4)] max-[760px]:w-[calc((100%-12px)/2)] max-[560px]:w-[calc((100%-8px)/2)]">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="aspect-[4/3] w-full bg-line" aria-hidden="true" />
        <div className="space-y-2 p-3">
          <Bar className="h-3 w-3/4" />
          <Bar className="h-3 w-1/2" />
        </div>
      </div>
    </li>
  );
}

function RowPlaceholder({ title }) {
  return (
    <section
      className="mx-auto mt-7 w-full max-w-[1280px] px-5 max-[560px]:px-3.5"
      aria-busy="true"
      aria-label={title}
    >
      <div className="mb-3.5 flex items-end justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="h-[24px] w-1 rounded-[3px] bg-line-strong" aria-hidden="true" />
          <Bar className="h-4 w-[130px]" />
        </div>
        <Bar className="h-3 w-[64px]" />
      </div>
      <ul className="no-scrollbar flex gap-3 overflow-hidden pb-1.5 max-[560px]:flex-wrap max-[560px]:gap-2">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <CardPlaceholder key={index} />
        ))}
      </ul>
    </section>
  );
}

function TilesPlaceholder({ title }) {
  return (
    <section
      className="mx-auto mt-7 w-full max-w-[1280px] px-5 max-[560px]:px-3.5"
      aria-busy="true"
      aria-label={title}
    >
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="h-[24px] w-1 rounded-[3px] bg-line-strong" aria-hidden="true" />
        <Bar className="h-4 w-[150px]" />
      </div>
      <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-[104px] rounded-lg border border-line bg-line" />
        ))}
      </div>
    </section>
  );
}

/** Three shelves is the page's shape: the admin's rows replace them as they land. */
export function ShelfSkeletons() {
  const t = useCopy();

  return (
    <div role="status" aria-live="polite" aria-label={t('section.loading')}>
      <span className="sr-only">{t('section.loading')}</span>
      <RowPlaceholder title={t('section.shelvesLoading')} />
      <TilesPlaceholder title={t('section.tilesLoading')} />
      <RowPlaceholder title={t('section.shelvesLoading')} />
    </div>
  );
}
