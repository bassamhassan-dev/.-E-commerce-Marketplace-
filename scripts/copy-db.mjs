/**
 * Copy one MongoDB database into another, whole.
 *
 * The move to a cluster in the app's region needs the data somewhere else, and
 * mongodump is not installed here. The driver already is, so this walks every
 * collection, copies its documents as they are, and rebuilds the indexes the
 * source declares. Nothing is dropped on the target: it is expected to be empty.
 *
 *   SRC_URI=... DST_URI=... node scripts/copy-db.mjs
 *
 * It prints counts per collection and never prints either URI.
 */
import mongoose from 'mongoose';

const SRC = process.env.SRC_URI;
const DST = process.env.DST_URI;

if (!SRC || !DST) {
  console.error('SRC_URI and DST_URI are required');
  process.exit(2);
}

const source = await mongoose.createConnection(SRC, { serverSelectionTimeoutMS: 20000 }).asPromise();
const target = await mongoose.createConnection(DST, { serverSelectionTimeoutMS: 20000 }).asPromise();

const { db: srcDb } = source;
const { db: dstDb } = target;

const names = (await srcDb.listCollections().toArray())
  .map((row) => row.name)
  .filter((name) => !name.startsWith('system.'));

console.log('collections:', names.length);

for (const name of names) {
  const from = srcDb.collection(name);
  const to = dstDb.collection(name);
  const total = await from.countDocuments();
  const indexes = (await from.indexes()).filter((index) => index.name !== '_id_');

  let copied = 0;
  const cursor = from.find({}, { batchSize: 500 });
  let batch = [];
  for await (const doc of cursor) {
    batch.push(doc);
    if (batch.length === 500) {
      await to.insertMany(batch, { ordered: false });
      copied += batch.length;
      batch = [];
    }
  }
  if (batch.length) {
    await to.insertMany(batch, { ordered: false });
    copied += batch.length;
  }

  for (const index of indexes) {
    const { key, name: indexName, v, ns, background, ...options } = index;
    await to.createIndex(key, { name: indexName, ...options });
  }

  console.log(`${name}: ${copied}/${total} documents, ${indexes.length} indexes`);
}

await source.close();
await target.close();
console.log('done');
