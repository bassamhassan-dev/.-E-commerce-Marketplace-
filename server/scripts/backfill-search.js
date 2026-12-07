import { loadConfig } from '../src/infrastructure/config/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { Category } from '../src/modules/category/category.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { Store } from '../src/modules/seller/store.model.js';

/**
 * Fills in the search text for documents saved before search existed.
 *
 * The text is derived in a pre-save hook, so the only honest way to build it is
 * to save the document again. That is what this does, collection by collection,
 * and it prints how many it rebuilt.
 *
 *   npm run backfill:search
 *
 * It is a script on purpose: nothing in the app's boot path can trigger it. It
 * refuses to run when there is nothing to fix, and it re-counts at the end, so a
 * run that changed nothing cannot look like a run that worked.
 */
const COLLECTIONS = [
  { name: 'products', model: Product },
  { name: 'categories', model: Category },
  { name: 'stores', model: Store },
];

const MISSING = {
  $or: [{ 'search.text': { $exists: false } }, { 'search.text': '' }, { 'search.text': null }],
};

async function countMissing() {
  const counts = {};

  for (const { name, model } of COLLECTIONS) {
    counts[name] = await model.countDocuments(MISSING);
  }

  return counts;
}

function describe(counts) {
  return COLLECTIONS.map(({ name }) => `${counts[name]} ${name}`).join(', ');
}

async function main() {
  const config = loadConfig();
  const logger = createLogger({ ...config, log: { level: 'silent', pretty: false } });
  await connectDatabase(config, logger);

  const before = await countMissing();
  const total = Object.values(before).reduce((sum, count) => sum + count, 0);

  if (total === 0) {
    console.log('Nothing to backfill: every document already has its search text.');
    await disconnectDatabase();
    return;
  }

  console.log(`Before: ${describe(before)}`);

  for (const { name, model } of COLLECTIONS) {
    if (before[name] === 0) continue;

    const documents = await model.find(MISSING);

    for (const document of documents) {
      // save(), not updateOne: the hook is what rebuilds the text, and the model
      // refuses a name written any other way.
      await document.save();
    }

    console.log(`Rebuilt ${documents.length} ${name}.`);
  }

  const after = await countMissing();
  console.log(`After: ${describe(after)}`);

  if (Object.values(after).some((count) => count > 0)) {
    console.error('Some documents are still missing their search text.');
    process.exitCode = 1;
  }

  await disconnectDatabase();
}

main().catch(async (error) => {
  console.error(error);
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
});
