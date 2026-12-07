import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { Product } from '../src/modules/product/product.model.js';
import { SellerOrder } from '../src/modules/order/seller-order.model.js';
import { SELLER_ORDER_STATUS } from '../src/modules/order/order.states.js';

/**
 * Counts what already sold, so «الأكثر مبيعاً» is not empty on the day it ships.
 *
 * It reads the orders that are delivered today and writes the total per product
 * as the counter's starting point. It is safe to run twice: the value is set
 * from the orders, not added to whatever is there, so a second run cannot double
 * anything. A product nobody has bought is left at zero.
 *
 *   npm run backfill:sold
 */
export async function backfillSoldCounts({ logger = console } = {}) {
  const rows = await SellerOrder.aggregate([
    { $match: { status: SELLER_ORDER_STATUS.DELIVERED } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        sold: { $sum: '$items.quantity' },
      },
    },
  ]);

  if (rows.length === 0) {
    logger.log('No delivered orders: every product stays at zero.');
    return { products: 0, units: 0 };
  }

  await Product.bulkWrite(
    rows.map((row) => ({
      updateOne: { filter: { _id: row._id }, update: { $set: { soldCount: row.sold } } },
    })),
  );

  const units = rows.reduce((sum, row) => sum + row.sold, 0);
  logger.log(`Counted ${units} units across ${rows.length} products.`);

  return { products: rows.length, units };
}

async function main() {
  const config = loadConfig(process.env);
  const logger = createLogger(config.log);

  await connectDatabase(config.database, logger);

  try {
    await backfillSoldCounts({ logger });
  } finally {
    await disconnectDatabase(logger);
    await mongoose.connection.close().catch(() => {});
  }
}

// Only when run as a script: the test imports the function above, and importing
// it must not open a database connection of its own.
if (process.argv[1] && process.argv[1].endsWith('backfill-sold-counts.js')) {
  main().catch((error) => {
    console.error('Backfill failed:', error.message);
    process.exitCode = 1;
  });
}
