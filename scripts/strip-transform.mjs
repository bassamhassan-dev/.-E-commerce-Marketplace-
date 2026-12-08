/** Stored URLs should be the plain upload path; the client adds f_auto,q_auto,w_*. */
import mongoose from 'mongoose';
const c = await mongoose.createConnection(process.env.DST_URI, { serverSelectionTimeoutMS: 20000 }).asPromise();
const db = c.db;
const names = (await db.listCollections().toArray()).map((r) => r.name).filter((n) => !n.startsWith('system.'));
const fix = (v) => (typeof v === 'string' && v.includes('res.cloudinary.com') && v.includes('/f_auto,q_auto/dokkan/seed/'))
  ? v.replace('/f_auto,q_auto/dokkan/seed/', '/dokkan/seed/') : null;
let docs = 0, fields = 0;
const walk = (value, path, out) => {
  const next = fix(value);
  if (next) { out.push([path, next]); return; }
  if (Array.isArray(value)) return value.forEach((v, i) => walk(v, `${path}.${i}`, out));
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, out);
};
for (const name of names) {
  for (const doc of await db.collection(name).find({}).toArray()) {
    const hits = [];
    walk(doc, '', hits);
    if (!hits.length) continue;
    await db.collection(name).updateOne({ _id: doc._id }, { $set: Object.fromEntries(hits) });
    docs += 1; fields += hits.length;
  }
}
let left = 0;
for (const name of names) for (const doc of await db.collection(name).find({}).toArray()) { const h = []; walk(doc, '', h); left += h.length; }
console.log('docs', docs, 'fields', fields, 'transformed left', left);
// sample
const p = await db.collection('products').findOne({ 'images.0.url': /cloudinary/ });
console.log(JSON.stringify(p?.images?.[0]?.url));
await c.close();
