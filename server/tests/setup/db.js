import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { uriFilePath } from '../helpers/mongo-uri.js';

beforeAll(async () => {
  const uri = readFileSync(uriFilePath, 'utf8').trim();
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000 });
});

afterEach(async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
});
