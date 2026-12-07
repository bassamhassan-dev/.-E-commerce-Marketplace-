import { AppError } from '../errors/app-error.js';

const TARGETS = ['params', 'query', 'body'];

/**
 * Validates and *replaces* the request parts with the parsed result, so unknown
 * fields never reach a service and numbers/dates arrive already coerced.
 *
 * Express 5 defines `req.query` as a getter, so it is redefined rather than assigned.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const details = [];
    const parsed = {};

    for (const target of TARGETS) {
      const schema = schemas[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target]);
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
}
