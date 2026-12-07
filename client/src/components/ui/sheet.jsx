import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

import { cn } from '../../lib/utils';

/**
 * shadcn/ui Sheet, used for the cart. In this RTL layout the drawer is pinned to
 * the physical left edge and slides in from it, exactly like the prototype.
 * Radix gives us the focus trap, the ESC key and the aria wiring for free.
 */
export function Sheet({ open, onOpenChange, children }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="sheet-overlay fixed inset-0 z-90 bg-ink/55 backdrop-blur-[3px]" />
        <DialogPrimitive.Content className="sheet-content fixed inset-y-0 left-0 z-95 flex w-[min(420px,92vw)] flex-col bg-surface shadow-3 outline-none">
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function SheetCloseButton({ className, ...props }) {
  return (
    <DialogPrimitive.Close
      className={cn(
        'grid h-10 w-10 place-items-center rounded-full bg-surface text-body shadow-1 transition-colors hover:bg-hover-solid hover:text-hover-solid-text',
        className,
      )}
      {...props}
    >
      <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
    </DialogPrimitive.Close>
  );
}

export const SheetTitle = DialogPrimitive.Title;
