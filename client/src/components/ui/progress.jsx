import { cn } from '../../lib/utils';

/** A plain progress bar: the free-shipping meter in the cart. */
export function Progress({ value, isFree, className }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-pill bg-line', className)}>
      <span
        className={cn(
          'block h-full rounded-pill transition-[width,background] duration-500 ease-out-soft',
          isFree
            ? 'bg-[linear-gradient(90deg,var(--color-link),#1E8A6B)]'
            : 'bg-[linear-gradient(90deg,var(--color-gold),var(--color-gold-strong))]',
        )}
        style={{ width: clamped + '%' }}
      />
    </div>
  );
}
