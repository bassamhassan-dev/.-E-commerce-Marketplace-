import { useCopy } from '../../../lib/copy';

/**
 * What went wrong, in the panel that caused it.
 *
 * The API answers in codes and field details; a seller reads the message, and
 * when there are details they are the reason it failed, so they are shown.
 */
export function Problem({ error }) {
  const t = useCopy();

  if (!error) return null;

  const details = error.details ?? [];

  return (
    <div className="rounded-sm border border-danger/35 bg-danger-tint px-3 py-2">
      <p className="text-[12px] font-bold leading-relaxed text-danger">
        {error.message || t('bo.err.generic')}
      </p>
      {details.length ? (
        <ul className="mt-1 flex list-disc flex-col gap-0.5 ps-4">
          {details.map((detail) => (
            <li key={`${detail.field}-${detail.message}`} className="text-[11px] text-danger">
              {detail.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
