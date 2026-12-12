import { cn } from '../../lib/utils';

/**
 * The dashboard's one card, so every box on the screen has the same edge,
 * the same heading and the same padding.
 */
export function Panel({ title, hint, action, children, className, bodyClassName }) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-md border border-line bg-surface shadow-1',
        className,
      )}
    >
      {title ? (
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="font-head text-[13.5px] font-extrabold leading-tight text-body">
              {title}
            </h2>
            {hint ? (
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{hint}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn('flex-1 px-4 py-3.5', bodyClassName)}>{children}</div>
    </section>
  );
}

/**
 * Nothing to show, said plainly: an icon, what the box would have held, and why
 * it is empty. A zero is a fact; a blank box is a bug the reader has to guess at.
 */
export function Empty({ Icon, title, hint, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-2 py-6 text-center">
      {Icon ? (
        <span className="grid h-9 w-9 place-items-center rounded-pill bg-surface2 text-muted">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
        </span>
      ) : null}
      <p className="font-head text-[12.5px] font-extrabold text-body">{title}</p>
      {hint ? (
        <p className="max-w-[34ch] text-[11.5px] leading-relaxed text-muted">{hint}</p>
      ) : null}
      {action ? <div className="mt-1.5">{action}</div> : null}
    </div>
  );
}
