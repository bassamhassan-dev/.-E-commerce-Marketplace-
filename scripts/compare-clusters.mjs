import fs from 'node:fs';
import mongoose from 'mongoose';
const oldUri = fs.readFileSync('/tmp/mongodb-uri.txt', 'utf8').trim();
const newUri = fs.readFileSync('/tmp/mongodb-uri-new.txt', 'utf8').trim();
const open = async (uri, label) => {
  const c = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 20000 }).asPromise();
  console.log(label, 'host', c.host);
  return c;
};
const counts = async (c) => {
  const db = c.db;
  const names = (await db.listCollections().toArray()).map((r) => r.name).filter((n) => !n.startsWith('system.'));
  const out = {};
  for (const n of names) out[n] = await db.collection(n).countDocuments();
  return out;
};
const oldC = await open(oldUri, 'OLD');
const newC = await open(newUri, 'NEW');
const oldCounts = await counts(oldC);
const newCounts = await counts(newC);
console.log('OLD', JSON.stringify(oldCounts));
console.log('NEW', JSON.stringify(newCounts));

const ids = async (c, name) => (await c.db.collection(name).find({}, { projection: { _id: 1 } }).toArray()).map((d) => String(d._id)).sort();
const po = await ids(oldC, 'products');
const pn = await ids(newC, 'products');
const same = po.length === pn.length && po.every((v, i) => v === pn[i]);
const inter = po.filter((v) => pn.includes(v)).length;
console.log('products old', po.length, 'new', pn.length, 'identical ids', same, 'overlap', inter);
console.log('sample old ids', po.slice(0, 3), 'new', pn.slice(0, 3));
const so = await ids(oldC, 'stores');
const sn = await ids(newC, 'stores');
console.log('stores overlap', so.filter((v) => sn.includes(v)).length, 'of', so.length, '/', sn.length);

const o = await oldC.db.collection('products').find({}).limit(3).toArray();
console.log('old product sample', JSON.stringify(o.map((p) => ({ id: String(p._id), slug: p.slug, status: p.status, createdAt: p.createdAt }))));
const n = await newC.db.collection('products').find({}).limit(3).toArray();
console.log('new product sample', JSON.stringify(n.map((p) => ({ id: String(p._id), slug: p.slug, status: p.status, createdAt: p.createdAt }))));
const pub = (c) => c.db.collection('products').countDocuments({ status: 1 });
console.log('published old', await pub(oldC), 'new', await pub(newC));
const st = (c) => c.db.collection('stores').countDocuments({ status: 1 });
console.log('active stores old', await st(oldC), 'new', await st(newC));
await oldC.close(); await newC.close();
