/**
 * Move the /seed/ images the database points at onto Cloudinary.
 *
 * Same public_id every run, so a second run overwrites instead of duplicating.
 * Only URLs the database actually references are uploaded.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const [cloud, key, secret] = fs.readFileSync('/tmp/cloudinary.txt', 'utf8').trim().split('\n');
const DIR = path.resolve('client/public/seed');

const c = await mongoose.createConnection(process.env.DST_URI, { serverSelectionTimeoutMS: 20000 }).asPromise();
const db = c.db;

const urls = new Set();
const collect = (v) => {
  if (typeof v === 'string') { if (v.includes('/seed/')) urls.add(v); return; }
  if (Array.isArray(v)) return v.forEach(collect);
  if (v && typeof v === 'object') return Object.values(v).forEach(collect);
};
for (const name of ['products', 'dealblocks', 'categories', 'stores', 'brandwindows', 'promos', 'sitesettings']) {
  const docs = await db.collection(name).find({}).toArray();
  docs.forEach(collect);
}

const list = [...urls];
console.log('referenced /seed/ urls:', list.length);

const sign = (params) => {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') + secret;
  return crypto.createHash('sha1').update(toSign).digest('hex');
};

const upload = async (url) => {
  const base = url.split('/').pop();
  const file = path.join(DIR, base);
  const publicId = `dokkan/seed/${base.replace(/\.[^.]+$/, '')}`;
  if (!fs.existsSync(file)) return { url, ok: false, error: 'missing file' };
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = sign({ public_id: publicId, timestamp });
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'image/jpeg' }), base);
  form.append('api_key', key);
  form.append('timestamp', String(timestamp));
  form.append('public_id', publicId);
  form.append('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { url, ok: false, error: body?.error?.message || res.status };
  return { url, ok: true, secureUrl: body.secure_url, publicId: body.public_id, bytes: body.bytes };
};

const results = [];
let index = 0;
const worker = async () => {
  while (index < list.length) {
    const url = list[index++];
    try { results.push(await upload(url)); } catch (e) { results.push({ url, ok: false, error: String(e).slice(0, 80) }); }
  }
};
await Promise.all(Array.from({ length: 6 }, worker));

const ok = results.filter((r) => r.ok);
const bad = results.filter((r) => !r.ok);
console.log('uploaded', ok.length, 'failed', bad.length);
if (bad.length) console.log(bad.slice(0, 5).map((b) => `${b.url} ${b.error}`).join('\n'));
fs.writeFileSync('/tmp/seedmap.json', JSON.stringify(ok.map((r) => ({ from: r.url, to: r.secureUrl, publicId: r.publicId })), null, 1));
console.log('map written', ok.length);
await c.close();
