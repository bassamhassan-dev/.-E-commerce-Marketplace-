import rateLimit from 'express-rate-limit';
import { AppError } from '../errors/app-error.js';

/**
 * The address a limiter counts on.
 *
 * Express hands us `req.ip`, which for IPv6 is one of billions inside a /64 that
 * a single machine can rotate for free. Counting the /64 is what makes an
 * address limit mean anything, and it is what express-rate-limit does in the
 * versions that ship the helper. 7.5.1 does not export that helper, so the
 * normalising is done here rather than taking a dependency upgrade for it.
 */
function addressKey(ip) {
  if (!ip) return 'unknown';

  // IPv4 written the IPv6 way: ::ffff:1.2.3.4 is the plain address.
  const plain = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (!plain.includes(':')) return plain;

  const [head, tail] = plain.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [
    ...left,
    ...Array.from({ length: Math.max(0, 8 - left.length - right.length) }, () => '0'),
    ...right,
  ];

  return `${groups.slice(0, 4).join(':')}::/64`;
}

/**
 * Who is guessing: the account being tried, not the wire it comes from.
 *
 * An office, a university or one mobile carrier puts everybody behind a single
 * public address, so counting by address locks out the people sitting beside
 * the person guessing. The email in the body is the account; anything without
 * one falls back to the address.
 */
function accountKey(req) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  return email ? `account:${email}` : `ip:${addressKey(req.ip)}`;
}

function createLimiter({ windowMs, limit, name, enabled, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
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
 * feedback, which is open to visitors and is the one write an anonymous person
 * can make, and chat, which is the one place a signed-in person can write to
 * another person.
 */
export function createRateLimiters(config) {
  const {
    windowMs,
    apiMax,
    authMax,
    authIpMax,
    refreshMax,
    feedbackMax,
    aiMax,
    chatMax,
    enabled,
  } = config.rateLimit;

  return {
    // The ceiling for the whole API. A person browsing the shop stays far under
    // it; a scraper walks into it in under a minute. The per-route limiters
    // below are tighter, so a password guesser is stopped by auth, not by this.
    api: createLimiter({ windowMs, limit: apiMax, name: 'api', enabled }),
    // Ten guesses per account, and a much wider per-address ceiling under it so
    // one address spraying many accounts is still stopped.
    auth: createLimiter({ windowMs, limit: authMax, name: 'auth', enabled, keyGenerator: accountKey }),
    authIp: createLimiter({ windowMs, limit: authIpMax, name: 'auth-ip', enabled }),
    refresh: createLimiter({ windowMs, limit: refreshMax, name: 'refresh', enabled }),
    feedback: createLimiter({ windowMs, limit: feedbackMax, name: 'feedback', enabled }),
    // The writing service costs money per call, so it is counted per account.
    ai: createLimiter({
      windowMs,
      limit: aiMax,
      name: 'ai',
      enabled,
      keyGenerator: (req) => `user:${req.user?.id ?? addressKey(req.ip)}`,
    }),
    chat: createLimiter({ windowMs, limit: chatMax, name: 'chat', enabled }),
  };
}
