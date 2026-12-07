import { createRequire } from 'node:module';
import mongoose from 'mongoose';
import { sendSuccess } from '../../shared/utils/response.js';

const require = createRequire(import.meta.url);
const { version } = require('../../../package.json');

/**
 * Liveness + readiness in one call: process is up, and can it talk to the database.
 * `transactions` tells you whether this deployment can run checkouts safely.
 */
export function checkHealth(req, res) {
  const connected = mongoose.connection.readyState === 1;
  const { supportsTransactions, replicaSet, environment } = req.app.locals;

  return sendSuccess(
    res,
    {
      status: connected ? 'ok' : 'degraded',
      version,
      environment,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database: { connected, replicaSet, transactions: Boolean(supportsTransactions) },
    },
    { status: connected ? 200 : 503 },
  );
}
