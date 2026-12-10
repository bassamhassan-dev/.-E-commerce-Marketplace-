/**
 * One origin for the whole app: the built client and the API.
 *
 * Free hosts give a service a single port, and the client's refresh token is an
 * httpOnly SameSite=Lax cookie. Two different hosts under a public suffix (such
 * as onrender.com) count as different sites in the browser, so that cookie is
 * never sent back and every reload would log the user out. Serving the built
 * client and the API from one origin keeps the cookie first-party and lets
 * socket.io work through the same host.
 *
 * This process owns the public port. It starts the API as a child on an
 * internal port, serves client/dist, and forwards /api, /health, /docs and
 * WebSocket upgrades to the API.
 *
 * The API is not listening for the first stretch of that: on a free host it
 * waits on a cold database connection, measured at 25 seconds and at 111. The
 * gate in scripts/proxy/create-proxy.js holds requests for it and answers the
 * fallback page if it never arrives, instead of handing a visitor a shop whose
 * every call fails.
 */
import { spawn } from 'node:child_process';
import path from 'node:path';

import { createProxy } from './scripts/proxy/create-proxy.js';
import { startMemorySampler } from './server/src/infrastructure/observability/memory-sample.js';

const PUBLIC_PORT = Number(process.env.PORT || 10000);
const API_PORT = Number(process.env.API_INTERNAL_PORT || 4000);
const DIST = path.resolve('client/dist');

/* How long a request is held for the API before the fallback page answers it.
   Short: a cold free instance takes far longer than this, so the point of the
   hold is a fast restart, not a full boot. Past it the visitor gets the branded
   page, which refreshes itself every five seconds until the API is up. */
const PAGE_WAIT_MS = Number(process.env.API_BOOT_WAIT_MS || 8_000);
const API_WAIT_MS = Number(process.env.API_REQUEST_WAIT_MS || 5_000);

const startedAt = Date.now();

const { server, gate, tunnels } = createProxy({
  apiPort: API_PORT,
  dist: DIST,
  pageWaitMs: PAGE_WAIT_MS,
  apiWaitMs: API_WAIT_MS,
  onApiReady: () => {
    console.log(`API is listening after ${Math.round((Date.now() - startedAt) / 1000)}s`);
  },
});

server.listen(PUBLIC_PORT, '0.0.0.0', () => {
  console.log(`serving client/dist and proxying to the API on ${PUBLIC_PORT}`);
});

const api = spawn(process.execPath, ['server/src/server.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: String(API_PORT) },
});

/* This process has no logger, so the sampler writes through a shim that emits the
   same JSON shape pino does: one line, greppable, next to the API's own samples. */
const proxyLogger = {
  info: (fields, message) => {
    console.log(JSON.stringify({ level: 30, time: Date.now(), ...fields, msg: message }));
  },
};

// The API samples its own memory; this one is for the process holding the public
// port, which the API's sampler cannot see.
const stopMemorySample = startMemorySampler({
  logger: proxyLogger,
  prefix: 'proxy memory sample',
  counters: { tunnels },
});

const shutdown = (signal) => {
  stopMemorySample();
  gate.close();
  api.kill(signal);
  server.close(() => process.exit(0));
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
api.on('exit', (code) => {
  console.error(`API exited with ${code}`);
  process.exit(code ?? 1);
});
