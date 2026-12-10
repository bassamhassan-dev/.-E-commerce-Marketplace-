import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createSendFile } from '../../../scripts/proxy/serve-file.js';

/**
 * The build writes a .br and a .gz beside every text file, at a quality the
 * edge does not use (client/scripts/precompress.mjs). The proxy has to answer
 * with the twin the client accepts, and with the plain file when it accepts
 * neither, or a browser gets bytes it cannot read.
 */
const BODY = Buffer.from('export const answer = 42;\n'.repeat(400));
const BROTLI = zlib.brotliCompressSync(BODY);
const GZIP = zlib.gzipSync(BODY);

let dir;
let file;
let plainFile;
let server;
let port;
let sendFile;

function request(target, headers) {
  return new Promise((resolve, reject) => {
    const req = http.get(
      { host: '127.0.0.1', port, path: target, agent: false, headers },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () =>
          resolve({ headers: res.headers, status: res.statusCode, body: Buffer.concat(chunks) }),
        );
        res.on('error', reject);
      },
    );
    req.on('error', reject);
  });
}

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'send-file-encoding-'));
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });

  file = path.join(dir, 'assets', 'entry-abc123.js');
  fs.writeFileSync(file, BODY);
  fs.writeFileSync(`${file}.br`, BROTLI);
  fs.writeFileSync(`${file}.gz`, GZIP);

  plainFile = path.join(dir, 'assets', 'photo.jpg');
  fs.writeFileSync(plainFile, BODY);

  sendFile = createSendFile({ dist: dir });
  server = http.createServer((req, res) => {
    sendFile(req, res, req.url === '/photo.jpg' ? plainFile : file);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('serving the precompressed twin', () => {
  it('answers with brotli when the client takes brotli', async () => {
    const { headers, body } = await request('/entry.js', { 'accept-encoding': 'gzip, br' });

    expect(headers['content-encoding']).toBe('br');
    expect(headers.vary).toBe('Accept-Encoding');
    expect(Number(headers['content-length'])).toBe(BROTLI.length);
    expect(body.equals(BROTLI)).toBe(true);
    expect(zlib.brotliDecompressSync(body).equals(BODY)).toBe(true);
  });

  it('falls back to gzip when brotli is not on the list', async () => {
    const { headers, body } = await request('/entry.js', { 'accept-encoding': 'gzip' });

    expect(headers['content-encoding']).toBe('gzip');
    expect(Number(headers['content-length'])).toBe(GZIP.length);
    expect(zlib.gunzipSync(body).equals(BODY)).toBe(true);
  });

  it('sends the plain file when the client accepts no encoding', async () => {
    const { headers, body } = await request('/entry.js', { 'accept-encoding': 'identity' });

    expect(headers['content-encoding']).toBeUndefined();
    expect(headers.vary).toBeUndefined();
    expect(Number(headers['content-length'])).toBe(BODY.length);
    expect(body.equals(BODY)).toBe(true);
  });

  it('sends a file with no twin as it always did', async () => {
    const { headers, body } = await request('/photo.jpg', { 'accept-encoding': 'br' });

    expect(headers['content-encoding']).toBeUndefined();
    expect(body.equals(BODY)).toBe(true);
  });

  it('keeps the encoding in the tag so a revalidation cannot cross encodings', async () => {
    const first = await request('/entry.js', { 'accept-encoding': 'br' });
    const revalidated = await request('/entry.js', {
      'accept-encoding': 'br',
      'if-none-match': first.headers.etag,
    });

    expect(revalidated.status).toBe(304);

    const plainTag = await request('/entry.js', { 'accept-encoding': 'identity' });
    expect(plainTag.headers.etag).not.toBe(first.headers.etag);
  });
});
