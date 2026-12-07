import { writeFileSync } from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { uriFilePath } from './helpers/mongo-uri.js';

/**
 * A single-node replica set, because the app refuses to run without transactions.
 * Started once for the whole run, shared by every test file.
 */
export default async function globalSetup() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  writeFileSync(uriFilePath, replSet.getUri(), 'utf8');

  return async () => {
    await replSet.stop();
  };
}
