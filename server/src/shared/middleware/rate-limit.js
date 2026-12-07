import rateLimit from 'express-rate-limit';
import { AppError } from '../errors/app-error.js';

function createLimiter({ windowMs, limit, name, enabled }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // A CORS preflight is the browser asking, not the person; it never counts.
    skip: (req) => !enabled || req.method === 'OPTIONS',
    handler: (_req, _res, next) => {
      next(new AppError('RATE_LIMITED', `Too many requests on ${name}, try again later`));
    },
  });
}

/**
 * The API ceiling, then the tight ones: the auth endpoints that guess secrets,
 * refresh (legitimate clients call it more often, so it gets a wider budget),
 * and feedback, which is open to visitors and is the one write an anonymous
 * person can make.
 */
export function createRateLimiters(config) {
  const { windowMs, apiMax, authMax, refreshMax, feedbackMax, enabled } = config.rateLimit;

  return {
    // The ceiling for the whole API. A person browsing the shop stays far under
    // it; a scraper walks into it in under a minute. The per-route limiters
    // below are tighter, so a password guesser is stopped by auth, not by this.
    api: createLimiter({ windowMs, limit: apiMax, name: 'api', enabled }),
    auth: createLimiter({ windowMs, limit: authMax, name: 'auth', enabled }),
    refresh: createLimiter({ windowMs, limit: refreshMax, name: 'refresh', enabled }),
    feedback: createLimiter({ windowMs, limit: feedbackMax, name: 'feedback', enabled }),
  };
}
