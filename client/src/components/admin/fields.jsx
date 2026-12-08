import { cn } from '../../lib/utils';
import { useCopy } from '../../lib/copy';

/**
 * The day the admin picked, said in words. The browser decides how a date input
 * looks, and that follows the admin's own locale, so the line under the field
 * spells the meaning out instead of fighting the format.
 */
export function dayInWords(value, verb, lang = 'ar') {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  return `${verb} ${day}`;
}

/** A labelled input, the same shape as the sign-in screen's, on the same tokens. */
export function Field({ id, label, hint, error, echo, className, as = 'input', ...props }) {
  const Tag = as === 'textarea' ? 'textarea' : 'input';

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-head text-[12.5px] font-extrabold text-muted">
        {label}
      </label>
      <Tag
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        className={cn(
          'w-full rounded-sm border bg-surface2 px-3.5 text-[14px] text-body outline-none transition-colors duration-200 placeholder:text-placeholder',
          'focus:border-gold focus:ring-2 focus:ring-gold/25',
          error ? 'border-danger' : 'border-line hover:border-line-strong',
          Tag === 'textarea' ? 'min-h-[76px] py-2.5' : 'h-[44px]',
        )}
        {...props}
      />
      {echo ? <p className="mt-1.5 text-[11.5px] font-bold text-body">{echo}</p> : null}
      {error ? (
        <p className="mt-1.5 text-[11.5px] font-bold text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-[11.5px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** A switch. A control, not a checkbox: it is the whole point of the screen. */
export function Toggle({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill transition-colors duration-200 disabled:opacity-50',
        checked ? 'bg-gold' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'absolute h-5 w-5 rounded-full bg-surface shadow-1 transition-all duration-200',
          checked ? 'start-0.5' : 'start-[22px]',
        )}
      />
    </button>
  );
}

/** A titled block of fields, so the two editors read the same way. */
export function Section({ title, description, children }) {
  return (
    <section className="rounded-md border border-line bg-surface p-5 shadow-1">
      <h2 className="font-head text-[14.5px] font-extrabold text-body">{title}</h2>
      {description ? <p className="mt-1 text-[12px] text-muted">{description}</p> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** One of a small set of choices, as a row of pills. */
export function Chips({ value, onChange, options, label }) {
  const t = useCopy();

  return (
    <div role="group" aria-label={label ? t(label) : undefined} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-[36px] rounded-pill px-3.5 font-head text-[12.5px] font-extrabold transition-colors duration-200',
            value === option.value
              ? 'bg-chip-on text-chip-on-text'
              : 'border border-line bg-chip text-body hover:border-line-strong',
          )}
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  );
}
