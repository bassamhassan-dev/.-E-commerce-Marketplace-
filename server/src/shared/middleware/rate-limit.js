import rateLimit from 'express-rate-limit';
import { AppError } from '../errors/app-error.js';

function createLimiter({ windowMs, limit, name, enabled }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => !enabled,
    handler: (_req, _res, next) => {
      next(new AppError('RATE_LIMITED', `Too many requests on ${name}, try again later`));
    },
  });
}

/**
 * Two limiters: the auth endpoints that guess secrets, and refresh
 * (legitimate clients call it more often, so it gets a wider budget).
 */
export function createRateLimiters(config) {
  const { windowMs, authMax, refreshMax, enabled } = config.rateLimit;

  return {
    auth: createLimiter({ windowMs, limit: authMax, name: 'auth', enabled }),
    refresh: createLimiter({ windowMs, limit: refreshMax, name: 'refresh', enabled }),
  };
}
