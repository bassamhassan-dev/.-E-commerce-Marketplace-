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
 */
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import path from 'node:path';

import { startMemorySampler } from './server/src/infrastructure/observability/memory-sample.js';

const PUBLIC_PORT = Number(process.env.PORT || 10000);
const API_PORT = Number(process.env.API_INTERNAL_PORT || 4000);
const DIST = path.resolve('client/dist');
const API_PREFIXES = ['/api', '/health', '/docs', '/openapi.json', '/socket.io'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

/* Directories whose files never change under the same name: a build hash, or a
   photo the seed names once. Those can be kept by the browser. Everything else,
   index.html above all, still has to be revalidated. */
const IMMUTABLE_DIRS = new Set(['assets', 'seed', 'img', 'fonts']);

function cacheControlFor(file) {
  const top = path.relative(DIST, file).split(path.sep)[0];

  return IMMUTABLE_DIRS.has(top) ? 'public, max-age=31536000, immutable' : 'no-cache';
}

/**
 * One file, with the two headers that stop a repeat visit paying for it again.
 *
 * Without an ETag every reload sent the whole thing: the photos under /seed/
 * are 1.7MB, and a phone re-downloaded all of it on every visit. With one, the
 * browser asks and gets a 304.
 */
function sendFile(req, res, file, status = 200, known = null) {
  const respond = (stat) => {
    const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const lastModified = new Date(Math.floor(stat.mtimeMs / 1000) * 1000).toUTCString();
    const cacheControl = cacheControlFor(file);

    const ifNoneMatch = req.headers['if-none-match'];
    const ifModifiedSince = req.headers['if-modified-since'];
    const unchanged = ifNoneMatch
      ? ifNoneMatch.split(',').some((tag) => tag.trim() === etag || tag.trim() === '*')
      : ifModifiedSince
        ? Date.parse(ifModifiedSince) >= Date.parse(lastModified)
        : false;

    if (unchanged) {
      res.writeHead(304, {
        ETag: etag,
        'Last-Modified': lastModified,
        'Cache-Control': cacheControl,
      });
      return res.end();
    }

    res.writeHead(status, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': cacheControl,
      ETag: etag,
      'Last-Modified': lastModified,
    });

    if (req.method === 'HEAD') return res.end();

    return createReadStream(file).pipe(res);
  };

  if (known) return respond(known);

  return fs.stat(file, (error, stat) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }

    return respond(stat);
  });
}

function proxyHeaders(req) {
  return {
    ...req.headers,
    host: `127.0.0.1:${API_PORT}`,
    'x-forwarded-for': req.socket.remoteAddress || '',
    'x-forwarded-proto': req.headers['x-forwarded-proto'] || 'https',
    'x-forwarded-host': req.headers.host || '',
  };
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];

  if (API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    const upstream = http.request(
      {
        host: '127.0.0.1',
        port: API_PORT,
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
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    return res.end('Method not allowed');
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('Bad request');
  }

  const candidate = path.resolve(DIST, `.${decoded}`);
  if (!candidate.startsWith(DIST)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('Forbidden');
  }

  fs.stat(candidate, (error, stat) => {
    if (!error && stat.isFile()) return sendFile(req, res, candidate, 200, stat);
    // Single-page app: unknown paths are the client's own routes.
    const index = path.join(DIST, 'index.html');
    fs.stat(index, (indexError) => {
      if (indexError) {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        return res.end('Client build missing');
      }
      sendFile(req, res, index, 200);
    });
  });
});

// WebSocket upgrades are a raw TCP tunnel to the API; the handshake is the API's.
server.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(API_PORT, '127.0.0.1', () => {
    const headers = [];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      const value = name.toLowerCase() === 'host' ? `127.0.0.1:${API_PORT}` : req.rawHeaders[i + 1];
      headers.push(`${name}: ${value}`);
    }
    upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
    if (head && head.length > 0) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  upstream.on('error', close);
  socket.on('error', close);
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
});

const shutdown = (signal) => {
  stopMemorySample();
  api.kill(signal);
  server.close(() => process.exit(0));
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
api.on('exit', (code) => {
  console.error(`API exited with ${code}`);
  process.exit(code ?? 1);
});
