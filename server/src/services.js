import { createAuthService } from './modules/auth/auth.service.js';

/**
 * One place where every module's service is built with its dependencies.
 * Routes receive them through createRoutes({ services }).
 */
export function createServices({ config, logger, mailer }) {
  return {
    auth: createAuthService({ config, logger, mailer }),
  };
}
