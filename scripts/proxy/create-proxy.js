/**
 * The public server: the built client, the API behind it, and the gate that
 * waits for the API instead of failing in front of a visitor.
 *
 * Kept out of static-proxy.mjs so both boot paths can be run in a test without
 * spawning the real API: a fake upstream on a port is enough to see a request
 * held and then served, and a port that never opens is enough to see the
 * fallback page.
 */
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';

import { createApiGate, DEFAULT_API_WAIT_MS, DEFAULT_PAGE_WAIT_MS } from './api-gate.js';
import { createSendFile } from './serve-file.js';
import {
  STARTING_MARKER,
  STARTING_RETRY_SECONDS,
  startupPage,
  startingAnswer,
} from './startup-page.js';

export const API_PREFIXES = ['/api', '/health', '/docs', '/openapi.json', '/socket.io'];

export function isApiPath(pathname) {
  return API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * A person opening the page, as opposed to anything else that asks for one.
 *
 * Browsers say so before they navigate. A platform's readiness probe, a link
 * preview and a monitor do not, and they never run the app: serving them the
 * shell costs nothing and keeps a deploy's health check answering the way it
 * always has while the API boots.
 */
function isPageLoad(req) {
  return req.headers['sec-fetch-mode'] === 'navigate';
}

export function createProxy({
  apiPort,
  dist = path.resolve('client/dist'),
  pageWaitMs = DEFAULT_PAGE_WAIT_MS,
  apiWaitMs = DEFAULT_API_WAIT_MS,
  connect,
  onApiReady,
} = {}) {
  const sendFile = createSendFile({ dist });
  const gate = createApiGate({
    port: apiPort,
    pageWaitMs,
    apiWaitMs,
    connect,
    onReady: onApiReady,
  });

  function sendStartingPage(req, res) {
    if (res.headersSent || res.writableEnded) return;
    const body = Buffer.from(startupPage(), 'utf8');

    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'Retry-After': String(STARTING_RETRY_SECONDS),
      [STARTING_MARKER]: '1',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function sendStartingAnswer(req, res) {
    if (res.headersSent || res.writableEnded) return;
    const body = Buffer.from(startingAnswer(), 'utf8');

    res.writeHead(503, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'Retry-After': String(STARTING_RETRY_SECONDS),
      [STARTING_MARKER]: '1',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function proxyHeaders(req) {
    return {
      ...req.headers,
      host: `127.0.0.1:${apiPort}`,
      'x-forwarded-for': req.socket.remoteAddress || '',
      'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'https',
      'x-forwarded-host': req.headers.host || '',
    };
  }

  async function forwardApi(req, res) {
    if (!gate.isReady()) {
      const listening = await gate.wait('api');
      if (!listening) return sendStartingAnswer(req, res);
    }

    // The client may have given up during the wait.
    if (res.destroyed || res.writableEnded || req.destroyed) return;

    const upstream = http.request(
      {
        host: '127.0.0.1',
        port: apiPort,
        path: req.url,
        method: req.method,
        headers: proxyHeaders(req),
      },
      (upstreamRes) => {
        res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('API starting');
    });
    req.pipe(upstream);
  }

  function sendAppShell(req, res) {
    const index = path.join(dist, 'index.html');

    fs.stat(index, (error) => {
      if (error) {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        return res.end('Client build missing');
      }
      sendFile(req, res, index, 200);
    });
  }

  /** The page, once the API can answer the calls that page will make. */
  async function sendGatedAppShell(req, res) {
    const listening = await gate.wait('page');
    if (!listening) return sendStartingPage(req, res);
    if (res.destroyed || res.writableEnded) return;

    sendAppShell(req, res);
  }

  function handle(req, res) {
    const pathname = (req.url || '/').split('?')[0];

    if (isApiPath(pathname)) {
      forwardApi(req, res);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain' });
      res.end('Method not allowed');
      return;
    }

    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad request');
      return;
    }

    const candidate = path.resolve(dist, `.${decoded}`);
    if (!candidate.startsWith(dist)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }

    fs.stat(candidate, (error, stat) => {
      if (!error && stat.isFile()) return sendFile(req, res, candidate, 200, stat);
      // Single-page app: unknown paths are the client's own routes.
      if (!isPageLoad(req)) return sendAppShell(req, res);

      return sendGatedAppShell(req, res);
    });
  }

  const server = http.createServer(handle);

  // Live WebSocket upgrades. Each tunnel holds two sockets, the client's and a raw
  // TCP connection to the API, and nothing else in this process grows with
  // connections rather than requests. The memory line reports it.
  let openTunnels = 0;

  // WebSocket upgrades are a raw TCP tunnel to the API; the handshake is the API's.
  server.on('upgrade', async (req, socket, head) => {
    if (!gate.isReady() && !(await gate.wait('api'))) {
      socket.destroy();
      return;
    }

    openTunnels += 1;

    let closed = false;
    let upstream = null;
    const close = () => {
      // Both sides close a tunnel; the count comes down once.
      if (closed) return;
      closed = true;
      openTunnels -= 1;
      upstream?.destroy();
      socket.destroy();
    };

    upstream = net.connect(apiPort, '127.0.0.1', () => {
      const headers = [];
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        const name = req.rawHeaders[i];
        const value =
          name.toLowerCase() === 'host' ? `127.0.0.1:${apiPort}` : req.rawHeaders[i + 1];
        headers.push(`${name}: ${value}`);
      }
      upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
      if (head && head.length > 0) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    upstream.on('error', close);
    upstream.on('close', close);
    socket.on('error', close);
    socket.on('close', close);
    // An upgraded socket arrives with allowHalfOpen, so a peer's FIN leaves both
    // sockets open and the tunnel counted for ever. Either end finishing is the
    // end of the tunnel.
    upstream.on('end', close);
    socket.on('end', close);
  });

  server.on('close', () => gate.close());

  return {
    server,
    gate,
    tunnels: () => openTunnels,
    listen: (port, callback) => server.listen(port, '0.0.0.0', callback),
    close: (callback) => {
      gate.close();
      server.close(callback);
    },
  };
}
