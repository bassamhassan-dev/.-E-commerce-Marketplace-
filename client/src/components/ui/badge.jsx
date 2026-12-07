import { cva } from 'class-variance-authority';

import { cn } from '../../lib/utils';

/** Small pill label. `kind` picks the surface it sits on, never a new colour. */
const badgeVariants = cva('inline-flex items-center gap-1 rounded-pill font-head font-extrabold', {
  variants: {
    kind: {
      ink: 'bg-ink2 text-white',
      link: 'bg-link text-white',
      gold: 'bg-gold text-ink',
      crimson: 'bg-danger-bg text-white',
      tint: 'bg-link-tint text-link-deep',
      muted: 'border border-line bg-surface2 text-muted',
    },
    size: {
      sm: 'px-2 py-0.5 text-[10.5px]',
      md: 'px-2.5 py-1 text-[11.5px]',
    },
  },
  defaultVariants: { kind: 'ink', size: 'sm' },
});

export function Badge({ className, kind, size, ...props }) {
  return <span className={cn(badgeVariants({ kind, size }), className)} {...props} />;
}

export { badgeVariants };
