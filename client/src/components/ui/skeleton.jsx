import { useCopy } from '../../lib/copy';
import { cn } from '../../lib/utils';

/**
 * The app's one loading language: grey blocks shaped like the thing that is
 * coming, and nothing else. No fake prices, no fake counts, no fake titles —
 * a skeleton that shows numbers is a lie the customer reads before the truth
 * arrives.
 *
 * The pulse stops for anyone who asked for reduced motion; the shape stays.
 */
export function Skeleton({ className, rounded = 'rounded-sm' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'block animate-pulse bg-surface2 motion-reduce:animate-none',
        rounded,
        className,
      )}
    />
  );
}

/** One card, in the same boxes the real card uses, so nothing jumps. */
export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border border-line bg-surface">
      <Skeleton className="aspect-square w-full" rounded="rounded-none" />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-auto h-9 w-full" rounded="rounded-pill" />
      </div>
    </div>
  );
}

/** The grid's loading state, at the column count the grid actually uses. */
export function ProductGridSkeleton({ count = 10 }) {
  return (
    <ul
      aria-hidden="true"
      className="grid grid-cols-5 gap-3.5 max-[1400px]:grid-cols-4 max-[1180px]:grid-cols-3 max-[760px]:grid-cols-2 max-[760px]:gap-3 max-[560px]:gap-2.5"
    >
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>
          <ProductCardSkeleton />
        </li>
      ))}
    </ul>
  );
}

/** The chip row while the tree is on its way. */
export function ChipsSkeleton({ count = 8 }) {
  return (
    <div aria-hidden="true" className="flex w-full gap-1.5 overflow-hidden pb-1">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-8 w-24 shrink-0" rounded="rounded-pill" />
      ))}
    </div>
  );
}

/** The product page: the photo box, then the column of things beside it. */
export function ProductPageSkeleton() {
  return (
    <main aria-hidden="true" className="mx-auto w-full max-w-[1280px] px-5 py-8 max-[560px]:px-3.5">
      <div className="grid grid-cols-2 gap-8 max-[900px]:grid-cols-1">
        <Skeleton className="aspect-square w-full" rounded="rounded-lg" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="mt-3 h-12 w-full" rounded="rounded-pill" />
        </div>
      </div>
    </main>
  );
}

/**
 * The first paint, before anything is shaped enough to skeleton: the Dokkan
 * mark turning inside a gold ring, not a bare circle.
 */
export function BrandSpinner({ label }) {
  const t = useCopy();

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 py-14">
      <span className="relative grid h-12 w-12 place-items-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-[3px] border-gold/25 border-t-gold motion-reduce:animate-none"
        />
        <span className="font-head text-[17px] font-extrabold text-gold-strong">د</span>
      </span>
      <span className="text-[13px] text-muted">{label || t('shell.pageLoading')}</span>
    </div>
  );
}
