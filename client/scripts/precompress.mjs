/**
 * Compress the built client once, at the highest quality, at build time.
 *
 * Render's edge compresses every response it serves, but at a quality low
 * enough that its brotli comes out larger than gzip on our entry chunk (178KB
 * against 174KB). There is no setting for that on their side. Compressing here
 * instead means the file is compressed once per build, at quality 11, and the
 * edge has nothing left to do but pass the bytes along.
 *
 * One .br and one .gz per text file, next to the file itself, and only when
 * they are actually smaller. scripts/proxy/serve-file.js picks them up and
 * answers with the matching Content-Encoding.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST = path.resolve(process.argv[2] || 'dist');
const TYPES = new Set(['.js', '.mjs', '.css', '.html', '.svg', '.json', '.txt']);
const BROTLI_QUALITY = 11;
const GZIP_LEVEL = 9;

/* Below this a sidecar saves nothing worth a file: the headers cost more than
   the bytes it removes. */
const MIN_BYTES = 1024;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function brotli(buffer) {
  return zlib.brotliCompressSync(buffer, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length,
    },
  });
}

const totals = { raw: 0, br: 0, gz: 0, files: 0 };

if (!fs.existsSync(DIST)) {
  console.error(`precompress: no build at ${DIST}`);
  process.exit(1);
}

for (const file of walk(DIST)) {
  if (!TYPES.has(path.extname(file).toLowerCase())) continue;

  const raw = fs.readFileSync(file);
  if (raw.length < MIN_BYTES) continue;

  const br = brotli(raw);
  const gz = zlib.gzipSync(raw, { level: GZIP_LEVEL });

  if (br.length < raw.length) fs.writeFileSync(`${file}.br`, br);
  if (gz.length < raw.length) fs.writeFileSync(`${file}.gz`, gz);

  totals.raw += raw.length;
  totals.br += br.length;
  totals.gz += gz.length;
  totals.files += 1;
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`;
console.log(
  `precompress: ${totals.files} files ${kb(totals.raw)} raw, ` +
    `${kb(totals.br)} brotli q${BROTLI_QUALITY}, ${kb(totals.gz)} gzip ${GZIP_LEVEL}`,
);
