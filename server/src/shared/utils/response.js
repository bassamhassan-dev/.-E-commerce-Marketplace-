/**
 * One success shape for the whole API: { data } and, when it matters, { meta }.
 * Errors use the shape produced by the global error handler.
 */
export function sendSuccess(res, data, { status = 200, meta } = {}) {
  const body = meta === undefined ? { data } : { data, meta };
  return res.status(status).json(body);
}
