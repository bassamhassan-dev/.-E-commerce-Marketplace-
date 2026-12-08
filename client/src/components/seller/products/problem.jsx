import { useCopy } from '../../../lib/copy';
import { sellerMessage } from '../../../lib/sellerError';

/**
 * What went wrong, in the panel that caused it.
 *
 * The API answers in codes and English sentences; a seller reads the sentence
 * this screen owns for that code. The field details are not printed: they are
 * the server naming a field, and the seller's own form already marks it.
 */
export function Problem({ error }) {
  const t = useCopy();

  if (!error) return null;

  return (
    <div className="rounded-sm border border-danger/35 bg-danger-tint px-3 py-2">
      <p className="text-[12px] font-bold leading-relaxed text-danger">
        {sellerMessage(error, t, 'bo.err.generic')}
      </p>
    </div>
  );
}
