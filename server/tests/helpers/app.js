import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/infrastructure/config/index.js';
import { createLogger } from '../../src/infrastructure/logger/index.js';
import { createMailer } from '../../src/infrastructure/mail/index.js';
import { createServices } from '../../src/services.js';

/** Builds the real app against the test database, with a silent logger and an in-memory mailbox. */
export function buildTestApp({
  env = {},
  supportsTransactions = true,
  extraRouters = [],
  googleVerifier,
} = {}) {
  const config = loadConfig({ ...process.env, ...env });
  const logger = createLogger({ log: { level: 'silent', pretty: false } });
  const mailer = createMailer(config, logger);
  const services = createServices({ config, logger, mailer, googleVerifier });

  const app = createApp({
    config,
    logger,
    mailer,
    services,
    supportsTransactions,
    replicaSet: supportsTransactions ? 'rs0' : null,
    extraRouters,
  });

  return { app, config, logger, mailer, services };
}
