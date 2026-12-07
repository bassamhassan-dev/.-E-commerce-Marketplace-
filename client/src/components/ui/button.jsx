import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';

import { cn } from '../../lib/utils';

/**
 * shadcn/ui Button, with this project's variants: gold is the primary action
 * and always carries ink text; ghost is the secondary button that sits on the
 * dark hero photograph.
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-pill font-head font-bold whitespace-nowrap transition-all duration-200 ease-out-soft active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        gold: 'bg-gold text-ink shadow-gold hover:-translate-y-0.5 hover:bg-gold-strong',
        ghost:
          'border-[1.5px] border-white/45 bg-white/[0.07] text-white backdrop-blur-sm hover:-translate-y-0.5 hover:border-white hover:bg-white/15',
        outline: 'border border-line-strong bg-surface text-body hover:bg-surface2',
        dark: 'bg-ink text-gold hover:bg-ink-soft',
        quiet: 'bg-surface2 text-body hover:bg-line/60',
      },
      size: {
        md: 'min-h-[46px] px-[22px] text-[15px]',
        sm: 'min-h-[40px] px-4 text-[13.5px]',
        icon: 'h-10 w-10 p-0',
      },
      block: {
        true: 'w-full',
      },
    },
    defaultVariants: { variant: 'gold', size: 'md' },
  },
);

export function Button({ className, variant, size, block, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
}

export { buttonVariants };
