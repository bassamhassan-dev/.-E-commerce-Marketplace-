import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const [cloud, key, secret] = fs.readFileSync('/tmp/cloudinary.txt', 'utf8').trim().split('\n');
const DIR = path.resolve('client/public/img');
const names = process.argv.slice(2);
const sign = (p) => crypto.createHash('sha1').update(Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&') + secret).digest('hex');
const out = [];
for (const base of names) {
  const file = path.join(DIR, base);
  const publicId = `dokkan/img/${base.replace(/\.[^.]+$/, '')}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'image/jpeg' }), base);
  form.append('api_key', key);
  form.append('timestamp', String(timestamp));
  form.append('public_id', publicId);
  form.append('signature', sign({ public_id: publicId, timestamp }));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form });
  const body = await res.json().catch(() => ({}));
  out.push({ base, ok: res.ok, bytes: body.bytes, err: body?.error?.message, size: fs.statSync(file).size });
}
console.log(JSON.stringify(out, null, 1));
