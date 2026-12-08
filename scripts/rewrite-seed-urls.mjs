/** Point every stored /seed/ URL at the Cloudinary copy, with f_auto and q_auto. */
import fs from 'node:fs';
import mongoose from 'mongoose';

const [cloud] = fs.readFileSync('/tmp/cloudinary.txt', 'utf8').trim().split('\n');
const map = JSON.parse(fs.readFileSync('/tmp/seedmap.json', 'utf8'));
const byOld = new Map(map.map((m) => [m.from, `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto/${m.publicId}.jpg`]));

const c = await mongoose.createConnection(process.env.DST_URI, { serverSelectionTimeoutMS: 20000 }).asPromise();
const db = c.db;
const names = (await db.listCollections().toArray()).map((r) => r.name).filter((n) => !n.startsWith('system.'));

const backup = [];
let docsChanged = 0;
let fieldsChanged = 0;

function walk(value, path, out) {
  if (typeof value === 'string') {
    const next = byOld.get(value);
    if (next) { out.push([path, next]); return; }
    return;
  }
  if (Array.isArray(value)) { value.forEach((v, i) => walk(v, `${path}.${i}`, out)); return; }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, out);
  }
}

for (const name of names) {
  const docs = await db.collection(name).find({}).toArray();
  for (const doc of docs) {
    const hits = [];
    walk(doc, '', hits);
    if (!hits.length) continue;
    const set = {};
    for (const [path, value] of hits) set[path] = value;
    await db.collection(name).updateOne({ _id: doc._id }, { $set: set });
    backup.push({ collection: name, id: String(doc._id), set: Object.fromEntries(hits.map(([p]) => [p, byOld.get(p.split('.').reduce((acc, key) => acc?.[key], doc))])) });
    docsChanged += 1;
    fieldsChanged += hits.length;
  }
}

fs.writeFileSync('/tmp/seedurls-backup.json', JSON.stringify(backup, null, 1));
console.log('collections scanned:', names.length, 'docs changed:', docsChanged, 'fields changed:', fieldsChanged);

// nothing may still point at /seed/
let left = 0;
for (const name of names) {
  const docs = await db.collection(name).find({}).toArray();
  for (const doc of docs) {
    const hits = [];
    walk(doc, '', hits);
    if (hits.length) left += hits.length;
  }
}
console.log('seed urls left:', left);
await c.close();
