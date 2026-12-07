import { cn } from '../../lib/utils';

/** A plain progress bar. */
export function Progress({ value, className }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-pill bg-line', className)}>
      <span
        className={cn(
          'block h-full rounded-pill bg-[linear-gradient(90deg,var(--color-gold),var(--color-gold-strong))] transition-[width,background] duration-500 ease-out-soft',
        )}
        style={{ width: clamped + '%' }}
      />
    </div>
  );
}
