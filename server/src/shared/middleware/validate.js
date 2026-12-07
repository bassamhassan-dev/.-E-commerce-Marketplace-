import { AppError } from '../errors/app-error.js';

const TARGETS = ['params', 'query', 'body'];

/**
 * One schema per endpoint, shaped as `{ body, query, params }` - only the parts
 * that endpoint actually reads. Each part is validated and *replaced* with the
 * parsed result, so unknown fields never reach a service and numbers arrive
 * already coerced.
 *
 * Express 5 defines `req.query` as a getter, so it is redefined rather than assigned.
 */
export function validate(schema) {
  const shape = schema?.shape ?? {};

  const middleware = (req, _res, next) => {
    const details = [];
    const parsed = {};

    for (const target of TARGETS) {
      const targetSchema = shape[target];
      if (!targetSchema) continue;

      const result = targetSchema.safeParse(req[target]);
      if (!result.success) {
        details.push(
          ...result.error.issues.map((issue) => ({
            field: [target, ...issue.path].join('.'),
            message: issue.message,
          })),
        );
        continue;
      }

      parsed[target] = result.data;
      if (target === 'query') {
        Object.defineProperty(req, 'query', {
          value: result.data,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      } else {
        req[target] = result.data;
      }
    }

    req.validated = parsed;

    if (details.length > 0) return next(AppError.validation(details));
    return next();
  };

  // The schema itself is the API documentation for this request: the docs
  // generator reads it off the middleware rather than a copy that could drift.
  middleware.docs = { schema };
  return middleware;
}
