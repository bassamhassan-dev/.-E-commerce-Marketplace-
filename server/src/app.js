import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import { createHttpLogger } from './infrastructure/logger/index.js';
import { requestId } from './shared/middleware/request-id.js';
import { errorHandler, notFoundHandler } from './shared/middleware/error-handler.js';
import { createRateLimiters } from './shared/middleware/rate-limit.js';
import { createRouteTable, mountRouteTable } from './routes.js';
import { healthRouter } from './modules/health/health.routes.js';

/**
 * Builds the Express app. No listening, no database: that is server.js,
 * so tests can build the app against a throwaway database.
 */
export function createApp({
  config,
  logger,
  mailer,
  services = {},
  supportsTransactions = false,
  replicaSet = null,
  extraRouters = [],
}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.locals.config = config;
  app.locals.logger = logger;
  app.locals.mailer = mailer;
  app.locals.services = services;
  app.locals.supportsTransactions = supportsTransactions;
  app.locals.replicaSet = replicaSet;
  app.locals.environment = config.env;

  app.use(requestId);
  app.use(createHttpLogger(logger));
  // The API answers with JSON and nothing else, so its own policy is the
  // narrowest one there is: no scripts, no styles, no frames, no forms.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'none'"],
          'base-uri': ["'none'"],
          'form-action': ["'none'"],
          'frame-ancestors': ["'none'"],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: config.cors.origins,
      credentials: true,
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const rateLimiters = createRateLimiters(config);

  // The health check stays outside the API prefix, so a probe never spends a
  // person's budget and a limiter can never make the app look down.
  app.use('/health', healthRouter);
  app.use(config.apiPrefix, rateLimiters.api);

  // The table is kept on the app: the API document is built from it, and the
  // tests walk it to prove every admin route is guarded and documented.
  const routeTable = createRouteTable({ config, rateLimiters, services });
  app.locals.routeTable = routeTable;
  app.use(config.apiPrefix, mountRouteTable(routeTable));

  // Test-only mount points. Empty in every real run.
  for (const router of extraRouters) app.use(router.path, router.handler);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
