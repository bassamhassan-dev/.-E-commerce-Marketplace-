import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createSendFile } from '../../../scripts/proxy/serve-file.js';

/**
 * The proxy serves the built client. A page load pulls images, a reload or a
 * navigation aborts them, and the file behind an aborted response has to be let
 * go: with a plain pipe the read stream was left paused with its descriptor
 * open, so every abort cost the process a file until it restarted.
 *
 * The size is well past the socket and stream buffers so an abort on the first
 * chunk always lands mid-file.
 */
const SIZE = 2 * 1024 * 1024;

let dir;
let file;
let server;
let port;
let sendFile;

function openDescriptors() {
  return fs.readdirSync('/proc/self/fd').length;
}

async function settle(fn, timeoutMs = 3000) {
  const started = Date.now();
  let value = fn();

  while (!value && Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 25));
    value = fn();
  }

  return value;
}

/** One request, closing the connection so nothing lingers in a keep-alive pool. */
function get(onResponse) {
  const req = http.get(
    {
      host: '127.0.0.1',
      port,
      path: '/seed/photo.jpg',
      agent: false,
      headers: { connection: 'close' },
    },
    onResponse,
  );

  req.on('error', () => {});
  return req;
}

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'send-file-'));
  fs.mkdirSync(path.join(dir, 'seed'), { recursive: true });
  file = path.join(dir, 'seed', 'photo.jpg');
  fs.writeFileSync(file, Buffer.alloc(SIZE, 7));

  sendFile = createSendFile({ dist: dir });
  server = http.createServer((req, res) => sendFile(req, res, file));
  server.keepAliveTimeout = 1;

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('the proxy file server', () => {
  it('sends the whole file with an immutable cache header', async () => {
    const { length, headers } = await new Promise((resolve, reject) => {
      get((res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () =>
          resolve({ length: Buffer.concat(chunks).length, headers: res.headers }),
        );
        res.on('error', reject);
      });
    });

    expect(length).toBe(SIZE);
    expect(headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it.skipIf(process.platform !== 'linux')(
    'closes the file when the client aborts mid-file',
    async () => {
      // Warm up, so the baseline is a settled process rather than a cold one.
      await new Promise((resolve) => get((res) => res.resume().on('end', resolve)));

      const baseline = openDescriptors();
      const aborts = 20;

      for (let i = 0; i < aborts; i += 1) {
        await new Promise((resolve) => {
          const req = get((res) => {
            res.once('data', () => {
              req.destroy();
              resolve();
            });
            res.on('error', () => resolve());
          });
          req.on('error', () => resolve());
        });
      }

      // Each abort closes its own socket too, so the count settles back down only
      // if the file went with it. One abort is inside the noise; twenty is a
      // straight line: with a plain pipe this measured +20 descriptors.
      const closed = await settle(() => openDescriptors() <= baseline + 2);

      expect(closed).toBe(true);
    },
  );

  it('still serves a whole file after an aborted one', async () => {
    const length = await new Promise((resolve, reject) => {
      get((res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks).length));
        res.on('error', reject);
      });
    });

    expect(length).toBe(SIZE);
  });
});
