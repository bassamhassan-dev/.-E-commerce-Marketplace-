import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { DEFAULT_API_WAIT_MS, DEFAULT_PAGE_WAIT_MS } from '../../../scripts/proxy/api-gate.js';
import { createProxy } from '../../../scripts/proxy/create-proxy.js';
import { STARTING_MARKER } from '../../../scripts/proxy/startup-page.js';

/**
 * A cold boot, twice: the API listening a moment late, and the API never
 * listening at all.
 *
 * The proxy owns the public port and starts the API as a child, so a request
 * can arrive before there is anything behind the port. It used to be answered
 * at once with 502 "API starting", and the page drew that as an empty shop.
 * These tests hold the request instead, and are the reason the fallback page
 * and the gate can be trusted before the next deploy.
 */
const SHELL = '<!doctype html><html><head><title>the app</title></head><body>shell</body></html>';

let dir;
let apiServer;
let proxy;
const open = [];

function closeServer(server) {
  return new Promise((resolve) => {
    if (!server || !server.listening) return resolve();
    return server.close(() => resolve());
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = http.createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

/** One request that never shares a socket with the next one. */
function get(port, pathname, headers = {}) {
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    const req = http.get(
      {
        host: '127.0.0.1',
        port,
        path: pathname,
        agent: false,
        headers: { connection: 'close', ...headers },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
            elapsed: Date.now() - startedAt,
          }),
        );
      },
    );

    req.on('error', reject);
    open.push(req);
  });
}

async function startProxy({ pageWaitMs = 2000, apiWaitMs = 2000 } = {}) {
  const apiPort = await freePort();
  proxy = createProxy({ apiPort, dist: dir, pageWaitMs, apiWaitMs });
  await new Promise((resolve) => proxy.server.listen(0, '127.0.0.1', resolve));

  return { port: proxy.server.address().port, apiPort };
}

/** The API, a moment after the request that needs it. */
function startApiAfter(port, delayMs) {
  return new Promise((resolve) => {
    setTimeout(() => {
      apiServer = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ data: { seen: req.url } }));
      });
      apiServer.listen(port, '127.0.0.1', resolve);
    }, delayMs);
  });
}

afterEach(async () => {
  for (const req of open.splice(0)) req.destroy();
  await new Promise((resolve) => (proxy ? proxy.close(resolve) : resolve()));
  proxy = null;
  await closeServer(apiServer);
  apiServer = null;
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
  dir = null;
});

function makeDist() {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proxy-boot-'));
  fs.writeFileSync(path.join(dir, 'index.html'), SHELL);
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log("built");');
  return dir;
}

describe('the proxy while the API is starting', () => {
  it('holds a page for eight seconds at most, and an API call for five', () => {
    // A cold free instance takes far longer than either, so a long hold would
    // only be a blank page in front of the branded one.
    expect(DEFAULT_PAGE_WAIT_MS).toBe(8000);
    expect(DEFAULT_API_WAIT_MS).toBe(5000);
  });

  it('holds an API call until the API is listening, then answers it', async () => {
    makeDist();
    const { port, apiPort } = await startProxy();

    const call = get(port, '/api/v1/products');

    // The API arrives well after the request did.
    await startApiAfter(apiPort, 300);
    const answer = await call;

    expect(answer.status).toBe(200);
    expect(JSON.parse(answer.body).data.seen).toBe('/api/v1/products');
    expect(answer.elapsed).toBeGreaterThanOrEqual(250);
  });

  it('holds a page load and serves the app once the API is listening', async () => {
    makeDist();
    const { port, apiPort } = await startProxy();

    const call = get(port, '/', { 'sec-fetch-mode': 'navigate' });
    await startApiAfter(apiPort, 300);
    const answer = await call;

    expect(answer.status).toBe(200);
    expect(answer.body).toBe(SHELL);
    expect(answer.elapsed).toBeGreaterThanOrEqual(250);
  });

  it('gives a page load the starting page when the API never opens', async () => {
    makeDist();
    const { port } = await startProxy({ pageWaitMs: 150 });

    const answer = await get(port, '/', { 'sec-fetch-mode': 'navigate' });

    expect(answer.status).toBe(503);
    expect(answer.headers[STARTING_MARKER]).toBe('1');
    expect(answer.headers['retry-after']).toBe('5');
    expect(answer.headers['cache-control']).toBe('no-store');
    // Both languages, and not the app shell: the visitor is told the truth and
    // nothing is loaded that would call the API.
    expect(answer.body).toContain('جاري تشغيل المتجر');
    expect(answer.body).toContain('The store is starting');
    expect(answer.body).not.toContain('the app');
    expect(answer.body).not.toContain('<script');
    expect(answer.elapsed).toBeLessThan(2000);
  });

  it('gives an API call a JSON answer it can read when the bound runs out', async () => {
    makeDist();
    const { port } = await startProxy({ apiWaitMs: 100 });

    const answer = await get(port, '/api/v1/catalog/sections');

    expect(answer.status).toBe(503);
    expect(answer.headers[STARTING_MARKER]).toBe('1');
    expect(answer.headers['content-type']).toContain('application/json');
    expect(JSON.parse(answer.body).error.code).toBe('API_STARTING');
  });

  it('answers at once once the API is up', async () => {
    makeDist();
    const { port, apiPort } = await startProxy();
    await startApiAfter(apiPort, 0);

    const first = await get(port, '/api/v1/products');
    const second = await get(port, '/api/v1/products');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.elapsed).toBeLessThan(150);
  });

  it('serves the files it already has while the API boots', async () => {
    makeDist();
    const { port } = await startProxy({ pageWaitMs: 150 });

    const answer = await get(port, '/assets/app.js');

    expect(answer.status).toBe(200);
    expect(answer.body).toBe('console.log("built");');
  });

  it('keeps serving the shell to something that is not a person navigating', async () => {
    // A deploy's readiness probe, a link preview and a monitor never run the
    // app, so they are answered the way they always were rather than failing
    // the deploy while the API boots.
    makeDist();
    const { port } = await startProxy({ pageWaitMs: 150 });

    const answer = await get(port, '/');

    expect(answer.status).toBe(200);
    expect(answer.body).toBe(SHELL);
  });
});
