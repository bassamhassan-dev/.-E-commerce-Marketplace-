import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { Category } from '../src/modules/category/category.model.js';
import { InventoryMovement } from '../src/modules/inventory/inventory.model.js';
import { DealBlock } from '../src/modules/merch/deal-block.model.js';
import { Promo } from '../src/modules/merch/promo.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { SellerProfile } from '../src/modules/seller/seller-profile.model.js';
import { Store } from '../src/modules/seller/store.model.js';
import { User } from '../src/modules/user/user.model.js';

/**
 * Throw the demo data away and write it again from the seed.
 *
 *   npm run seed:reset
 *
 * The seed refuses to run twice, which is right for a fresh clone and wrong for
 * a database that already holds yesterday's demo catalogue. This is the way out
 * of that, and it is deliberately hard to fire at anything real:
 *
 *  - it never runs when NODE_ENV is production;
 *  - every account in the database has to be a demo account, meaning its email
 *    ends in @example.com. One real address and it stops, because a database
 *    with a real customer in it is not a demo database;
 *  - it prints what it is about to delete and the database it is about to
 *    delete it from before it deletes anything.
 *
 * What it clears is exactly what the seed writes: accounts, seller profiles,
 * stores, categories, products, inventory movements, promo cards and deal
 * blocks. It does not touch a database it does not recognise.
 */
const DEMO_DOMAIN = '@example.com';
const COLLECTIONS = [
  ['deal blocks', DealBlock],
  ['promo cards', Promo],
  ['inventory movements', InventoryMovement],
  ['products', Product],
  ['categories', Category],
  ['stores', Store],
  ['seller profiles', SellerProfile],
  ['accounts', User],
];

async function reset() {
  const config = loadConfig();
  const logger = createLogger({ ...config, log: { level: 'silent', pretty: false } });

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset: NODE_ENV is production.');
  }

  await connectDatabase(config, logger);

  try {
    const db = mongoose.connection.db;
    const users = await User.find({}).select('email').lean();
    const foreign = users.filter((user) => !String(user.email).endsWith(DEMO_DOMAIN));

    if (foreign.length > 0) {
      throw new Error(
        `Refusing to reset: ${foreign.length} account(s) in "${db.databaseName}" are not demo accounts ` +
          `(first: ${foreign[0].email}). Point this at a demo database.`,
      );
    }

    // Counted and cleared through the driver, not through the models: inventory
    // movements are append-only at the model layer, and a demo reset is not the
    // place to argue with that guard.
    const counts = [];
    for (const [label, model] of COLLECTIONS) {
      counts.push(`${await db.collection(model.collection.name).countDocuments()} ${label}`);
    }

    console.log(`Database: ${db.databaseName} (${users.length} demo accounts)`);
    console.log(`Clearing: ${counts.join(', ')}`);

    for (const [, model] of COLLECTIONS) await db.collection(model.collection.name).deleteMany({});

    console.log('Cleared. Writing the demo catalogue again...');

    // The seed runs as its own process: it connects, writes and closes on its
    // own terms, with no session state left over from the deletes above.
    const { spawnSync } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const seedPath = fileURLToPath(new URL('./seed.js', import.meta.url));
    const result = spawnSync(process.execPath, [seedPath], { stdio: 'inherit', env: process.env });

    if (result.status !== 0) throw new Error(`The seed exited with ${result.status}`);
  } finally {
    await disconnectDatabase(logger);
    await mongoose.connection.close().catch(() => {});
  }
}

reset().catch((error) => {
  console.error('Reset failed:', error.message);
  process.exitCode = 1;
});
