import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

import { cn } from '../../lib/utils';

/** shadcn/ui Dialog, used for the brand book. */
export function Dialog({ open, onOpenChange, children, labelledBy, widthClass }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-100 bg-ink/62 backdrop-blur-[5px]" />
        <DialogPrimitive.Content
          aria-labelledby={labelledBy}
          className={cn(
            'dialog-content fixed left-1/2 top-1/2 z-100 flex max-h-[88vh]',
            widthClass || 'w-[min(680px,calc(100vw-32px))]',
            '-translate-x-1/2 -translate-y-1/2 flex-col rounded-lg bg-surface shadow-3 outline-none',
          )}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function DialogCloseButton({ className, ...props }) {
  return (
    <DialogPrimitive.Close
      className={cn(
        'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-body shadow-1 transition-colors hover:bg-hover-solid hover:text-hover-solid-text',
        className,
      )}
      {...props}
    >
      <X className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
    </DialogPrimitive.Close>
  );
}

export const DialogTitle = DialogPrimitive.Title;
