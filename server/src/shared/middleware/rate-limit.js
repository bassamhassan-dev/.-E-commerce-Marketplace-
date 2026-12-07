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
 * Three limiters: the auth endpoints that guess secrets, refresh (legitimate
 * clients call it more often, so it gets a wider budget), and feedback, which is
 * open to visitors and is the one write an anonymous person can make.
 */
export function createRateLimiters(config) {
  const { windowMs, authMax, refreshMax, feedbackMax, enabled } = config.rateLimit;

  return {
    auth: createLimiter({ windowMs, limit: authMax, name: 'auth', enabled }),
    refresh: createLimiter({ windowMs, limit: refreshMax, name: 'refresh', enabled }),
    feedback: createLimiter({ windowMs, limit: feedbackMax, name: 'feedback', enabled }),
  };
}
