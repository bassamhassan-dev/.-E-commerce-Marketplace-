// Local preview: serve client/dist on :4000 and proxy /api to the live API so
// the client sees one origin (no CORS) while we iterate on layout.
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('/downloads/dokkan/client/dist');
const UP = { host: 'dokkan-cqum.onrender.com', port: 443 };
const PORT = 4000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

http
  .createServer((req, res) => {
    if (req.url.startsWith('/api')) {
      const up = https.request(
        { ...UP, path: req.url, method: req.method, headers: { ...req.headers, host: UP.host } },
        (answer) => {
          res.writeHead(answer.statusCode, answer.headers);
          answer.pipe(res);
        },
      );
      up.on('error', (e) => {
        res.writeHead(502);
        res.end('proxy: ' + e.message);
      });
      req.pipe(up);
      return;
    }
    const clean = decodeURIComponent(req.url.split('?')[0]);
    let file = path.join(DIST, clean);
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, 'index.html');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => console.log('preview on http://localhost:' + PORT));
