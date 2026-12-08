import { cn } from '../../lib/utils';

/**
 * The one-line confirmation, with no position of its own.
 *
 * Where it floats belongs to the screen that shows it: the page lifts it above
 * the phone's bottom band, and the cart drawer puts it above its own checkout
 * row, because a line that covers the button it is talking about is no use.
 */
export function Toast({ message, className }) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center gap-2 rounded-pill bg-toast-bg px-5 py-2.5 text-[13.5px] font-bold text-white shadow-3 ring-1 ring-toast-ring',
        className,
      )}
    >
      <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />
      {message}
    </div>
  );
}
