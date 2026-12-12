/**
 * Why the AI description did not arrive, in the terms the seller can act on.
 *
 * Three different things used to read as one sentence: the writing service
 * being down, a field the seller still has to fill, and anything else. A seller
 * who has not picked a category was told the service was unavailable, so they
 * waited for something that was never broken instead of finishing the form.
 *
 * The code decides, not the status alone: AI_UNAVAILABLE is the provider, and a
 * validation refusal is the form.
 */
export function writeProblemFor(error) {
  if (error?.code === 'AI_UNAVAILABLE') return 'unavailable';
  if (error?.code === 'VALIDATION_ERROR' || error?.status === 422) return 'validation';

  return 'failed';
}

/** The line each reason is said with. */
export const WRITE_PROBLEM_COPY = {
  unavailable: 'bo.ed.aiUnavailable',
  validation: 'bo.err.checkFields',
  failed: 'bo.ed.writeFailed',
};
