import { loadConfig, ConfigError } from './infrastructure/config/index.js';
import { createLogger } from './infrastructure/logger/index.js';
import {
  connectDatabase,
  disconnectDatabase,
  DatabaseSetupError,
} from './infrastructure/database/connection.js';
import { createMailer } from './infrastructure/mail/index.js';
import { createApp } from './app.js';
import { attachChatSocket } from './modules/chat/chat.socket.js';
import { createServices } from './services.js';
import { rateLimitStoreSize } from './shared/middleware/rate-limit.js';
import { startMemorySampler } from './infrastructure/observability/memory-sample.js';

async function main() {
  let config;

  try {
    config = loadConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`\n[config] ${error.message}\n\n`);
      process.exit(1);
    }
    throw error;
  }

  const logger = createLogger(config);

  let connection;
  try {
    connection = await connectDatabase(config, logger);
  } catch (error) {
    if (error instanceof DatabaseSetupError) {
      logger.fatal({ err: error }, 'MongoDB is not a replica set');
      process.stderr.write(`\n[db] ${error.message}\n`);
      process.exit(1);
    }
    logger.fatal({ err: error }, 'Could not connect to MongoDB');
    process.stderr.write(`\n[db] Could not connect to MongoDB: ${error.message}\n\n`);
    process.exit(1);
  }

  const mailer = createMailer(config, logger);
  const services = createServices({ config, logger, mailer });
  const app = createApp({
    config,
    logger,
    mailer,
    services,
    supportsTransactions: connection.supportsTransactions,
    replicaSet: connection.replicaSet,
  });

  const server = app.listen(config.port, () => {
    logger.info(
      { port: config.port, env: config.env, mail: mailer.mode },
      `API listening on http://localhost:${config.port}${config.apiPrefix}`,
    );
  });

  // The chat's push channel rides on the same HTTP server, so there is one port
  // and one origin to allow.
  const io = attachChatSocket({
    server,
    config,
    logger,
    service: services.chat,
    events: services.chatEvents,
    notificationEvents: services.notificationEvents,
  });

  // One line every thirty seconds: the instrument for the out-of-memory crash
  // loop of 9 December, so the next one is a curve in the log instead of a guess.
  const stopMemorySample = startMemorySampler({
    logger,
    io,
    rateLimitEntries: rateLimitStoreSize,
  });

  const shutdown = (signal) => {
    logger.info({ signal }, 'shutting down');

    // An open socket holds the HTTP server open, so it closes first: io.close
    // drops every connection and then closes the server underneath it.
    stopMemorySample();

    io.close(() => {
      disconnectDatabase().finally(() => {
        logger.info('shutdown complete');
        process.exit(0);
      });
    });

    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'unhandled promise rejection');
  });

  process.on('uncaughtException', (error) => {
    logger.fatal({ err: error }, 'uncaught exception');
    process.exit(1);
  });
}

main();
