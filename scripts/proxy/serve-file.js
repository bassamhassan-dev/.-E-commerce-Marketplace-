/**
 * Serving the built client: one file, its headers, and a stream that ends when
 * the client does.
 *
 * Lifted out of static-proxy.mjs so the abort path can be tested against a real
 * socket instead of argued about.
 */
import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';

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

/* The build writes these beside every text file (client/scripts/precompress.mjs),
   at a quality the edge does not use. Order matters: the first one the client
   accepts wins, and brotli is the smaller of the two. */
const ENCODINGS = [
  { name: 'br', suffix: '.br' },
  { name: 'gzip', suffix: '.gz' },
];

function acceptedEncodings(req) {
  return String(req.headers['accept-encoding'] || '')
    .toLowerCase()
    .split(',')
    .map((part) => part.trim().split(';')[0])
    .filter(Boolean);
}

/**
 * The precompressed twin of this file, if the client takes one.
 *
 * A miss is the normal case for photos and fonts, which the build does not
 * compress: no twin, no header, the raw file as before.
 */
function pickEncoding(req, file) {
  const accepted = acceptedEncodings(req);
  if (accepted.length === 0) return null;

  for (const encoding of ENCODINGS) {
    if (!accepted.includes(encoding.name) && !accepted.includes('*')) continue;

    const variant = `${file}${encoding.suffix}`;
    try {
      const stat = fs.statSync(variant);
      return { name: encoding.name, file: variant, size: stat.size, mtimeMs: stat.mtimeMs };
    } catch {
      /* no twin for this file */
    }
  }

  return null;
}

export function createSendFile({ dist }) {
  function cacheControlFor(file) {
    const top = path.relative(dist, file).split(path.sep)[0];

    return IMMUTABLE_DIRS.has(top) ? 'public, max-age=31536000, immutable' : 'no-cache';
  }

  /**
   * One file, with the two headers that stop a repeat visit paying for it again.
   *
   * Without an ETag every reload sent the whole thing: the photos under /seed/
   * are 1.7MB, and a phone re-downloaded all of it on every visit. With one, the
   * browser asks and gets a 304.
   */
  return function sendFile(req, res, file, status = 200, known = null) {
    const respond = (stat) => {
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const cacheControl = cacheControlFor(file);
      const encoded = pickEncoding(req, file);
      /* The encoding belongs in the tag: the same URL answers with different
         bytes per client, and a shared cache keyed on one tag would hand a
         brotli body to a client that never asked for it. */
      const variant = encoded ? `-${encoded.name}` : '';
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}${variant}"`;
      const lastModified = new Date(Math.floor(stat.mtimeMs / 1000) * 1000).toUTCString();
      const vary = encoded ? { Vary: 'Accept-Encoding' } : {};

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
          ...vary,
        });
        return res.end();
      }

      res.writeHead(status, {
        'Content-Type': type,
        'Content-Length': encoded ? encoded.size : stat.size,
        'Cache-Control': cacheControl,
        ETag: etag,
        'Last-Modified': lastModified,
        ...(encoded ? { 'Content-Encoding': encoded.name } : {}),
        ...vary,
      });

      if (req.method === 'HEAD') return res.end();

      // pipeline, not pipe. With pipe a client that walked away mid-file left the
      // read stream running to the last byte, holding a descriptor for an image
      // nobody would ever receive: a reload or a navigation aborts a page's
      // images, and every abort kept one alive. pipeline tears the read stream
      // down when the response does.
      return pipeline(createReadStream(encoded ? encoded.file : file), res, (error) => {
        if (error && !res.writableEnded) res.destroy();
      });
    };

    if (known) return respond(known);

    return fs.stat(file, (error, stat) => {
      if (error) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        return res.end('Not found');
      }

      return respond(stat);
    });
  };
}
