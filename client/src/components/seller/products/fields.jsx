import { cn } from '../../../lib/utils';

/** The one input style the panel uses, so a form and a filter cannot drift apart. */
const INPUT =
  'h-[42px] w-full rounded-sm border border-line bg-surface2 px-3 text-[13.5px] text-body outline-none transition-colors duration-200 placeholder:text-placeholder hover:border-line-strong focus:border-gold focus:ring-2 focus:ring-gold/25';

export function Field({ id, label, hint, invalid, className, ...props }) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block font-head text-[12px] font-extrabold text-muted"
      >
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={invalid || undefined}
        className={cn(INPUT, invalid && 'border-danger')}
        {...props}
      />
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

export function Area({ id, label, hint, rows = 4, className, labelAction, ...props }) {
  return (
    <div className={className}>
      {/* One label per field: a control that belongs to the field rides on the
          label's own row instead of printing the label a second time above it. */}
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block font-head text-[12px] font-extrabold text-muted">
          {label}
        </label>
        {labelAction}
      </div>
      <textarea
        id={id}
        name={id}
        rows={rows}
        className={cn(INPUT, 'h-auto resize-y py-2.5 leading-relaxed')}
        {...props}
      />
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

export function Picker({ id, label, hint, className, children, ...props }) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block font-head text-[12px] font-extrabold text-muted"
      >
        {label}
      </label>
      <select id={id} name={id} className={cn(INPUT, 'cursor-pointer')} {...props}>
        {children}
      </select>
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}
