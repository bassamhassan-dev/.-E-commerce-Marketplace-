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

      // pipeline, not pipe. With pipe a client that walked away mid-file left the
      // read stream running to the last byte, holding a descriptor for an image
      // nobody would ever receive: a reload or a navigation aborts a page's
      // images, and every abort kept one alive. pipeline tears the read stream
      // down when the response does.
      return pipeline(createReadStream(file), res, (error) => {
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
