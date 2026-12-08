import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { Address } from '../src/modules/address/address.model.js';
import { AuditLog } from '../src/modules/audit/audit-log.model.js';
import { Session } from '../src/modules/auth/session.model.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { Category } from '../src/modules/category/category.model.js';
import { Conversation } from '../src/modules/chat/chat.conversation.model.js';
import { Message } from '../src/modules/chat/chat.message.model.js';
import { Coupon, CouponRedemption } from '../src/modules/coupon/coupon.model.js';
import { Feedback } from '../src/modules/feedback/feedback.model.js';
import { InventoryMovement } from '../src/modules/inventory/inventory.model.js';
import { CodRemittance } from '../src/modules/ledger/cod-remittance.model.js';
import { CommissionPayment } from '../src/modules/ledger/commission-payment.model.js';
import { CommissionRate } from '../src/modules/ledger/commission-rate.model.js';
import { LedgerEntry } from '../src/modules/ledger/ledger-entry.model.js';
import { BrandWindow } from '../src/modules/merch/brand-window.model.js';
import { DealBlock } from '../src/modules/merch/deal-block.model.js';
import { Promo } from '../src/modules/merch/promo.model.js';
import { Notification } from '../src/modules/notification/notification.model.js';
import { Counter } from '../src/modules/order/counter.model.js';
import { Order } from '../src/modules/order/order.model.js';
import { OrderTransition } from '../src/modules/order/order-transition.model.js';
import { SellerOrder } from '../src/modules/order/seller-order.model.js';
import { Shipment } from '../src/modules/order/shipment.model.js';
import { ShipmentEvent } from '../src/modules/order/shipment-event.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { ReturnRequest } from '../src/modules/return/return.model.js';
import { Review } from '../src/modules/review/review.model.js';
import { SellerProfile } from '../src/modules/seller/seller-profile.model.js';
import { Store } from '../src/modules/seller/store.model.js';
import { User } from '../src/modules/user/user.model.js';

/**
 * Throw the demo data away - everything the demo produced, not only the
 * catalogue - and write it again from the seed.
 *
 *   npm run seed:reset -- --yes
 *
 * Without `--yes` it deletes nothing: it prints what it would clear and stops,
 * because a reset that fires on a plain command is a reset that eventually
 * fires on someone's afternoon of testing.
 *
 * What it clears is every collection, children first: orders and the rows that
 * hang off them (seller orders, shipments, tracking events, transitions,
 * returns, ledger entries, commission rates and payments, COD remittances),
 * then carts, addresses, notifications, reviews, chat, sessions, the audit log,
 * feedback, counters, the catalogue and finally the accounts. Leaving any of
 * those behind is what used to make the next run look broken: an order pointing
 * at a customer who no longer exists is not a demo, it is a bug report.
 *
 * Guards, checked before anything is deleted:
 *  - it never runs when NODE_ENV is production;
 *  - every account must be a demo account (an @example.com address), because a
 *    database with a real customer in it is not a demo database;
 *  - after the clear it proves the database is empty, and after the seed it
 *    proves nothing points at a row that is not there (see findOrphans).
 */
const DEMO_DOMAIN = '@example.com';

/** Children before parents. Deleting in this order never orphans a live row. */
const CLEAR_ORDER = [
  ['shipment events', ShipmentEvent],
  ['shipments', Shipment],
  ['order transitions', OrderTransition],
  ['return requests', ReturnRequest],
  ['seller orders', SellerOrder],
  ['orders', Order],
  ['COD remittances', CodRemittance],
  ['commission payments', CommissionPayment],
  ['ledger entries', LedgerEntry],
  ['commission rates', CommissionRate],
  ['coupon redemptions', CouponRedemption],
  ['coupons', Coupon],
  ['carts', Cart],
  ['addresses', Address],
  ['notifications', Notification],
  ['reviews', Review],
  ['chat messages', Message],
  ['chat conversations', Conversation],
  ['audit log entries', AuditLog],
  ['feedback messages', Feedback],
  ['sessions', Session],
  ['counters', Counter],
  ['inventory movements', InventoryMovement],
  ['deal blocks', DealBlock],
  ['promo cards', Promo],
  ['brand windows', BrandWindow],
  ['products', Product],
  ['categories', Category],
  ['stores', Store],
  ['seller profiles', SellerProfile],
  ['accounts', User],
];

function isObjectId(value) {
  return value !== null && typeof value === 'object' && value._bsontype === 'ObjectId';
}

function collectObjectIds(value, path, found) {
  if (isObjectId(value)) {
    found.push({ path, id: String(value) });
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => collectObjectIds(item, `${path}[${index}]`, found));
    return;
  }

  if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const [key, child] of Object.entries(value)) {
      if (key === '_id') continue;
      collectObjectIds(child, path ? `${path}.${key}` : key, found);
    }
  }
}

/** Ids of embedded documents (a variant inside a product, a line inside an order). */
function collectEmbeddedIds(value, known) {
  if (Array.isArray(value)) {
    for (const item of value) collectEmbeddedIds(item, known);
    return;
  }

  if (!value || typeof value !== 'object' || value instanceof Date) return;

  for (const [key, child] of Object.entries(value)) {
    if (key === '_id' && isObjectId(child)) {
      known.add(String(child));
      continue;
    }
    collectEmbeddedIds(child, known);
  }
}

/**
 * Every id in the database, then every reference to an id that is not in it.
 * Deliberately not a hand-written list of relations: a new collection is
 * covered the day it is written, without anyone remembering this file.
 */
export async function findOrphans(db) {
  const names = (await db.listCollections().toArray())
    .map((collection) => collection.name)
    .filter((name) => !name.startsWith('system.'));

  // An id is a document's own _id, or the _id of something embedded in one:
  // a product's variants live inside the product, and a movement that points at
  // a variant is pointing at a row that does exist.
  const known = new Set();
  for (const name of names) {
    const docs = await db.collection(name).find({}).toArray();
    for (const doc of docs) {
      known.add(String(doc._id));
      collectEmbeddedIds(doc, known);
    }
  }

  const orphans = [];
  for (const name of names) {
    const docs = await db.collection(name).find({}).toArray();
    for (const doc of docs) {
      const references = [];
      collectObjectIds(doc, '', references);
      for (const reference of references) {
        if (!known.has(reference.id)) {
          orphans.push({
            collection: name,
            id: String(doc._id),
            field: reference.path,
            missing: reference.id,
          });
        }
      }
    }
  }

  return orphans;
}

async function countsByCollection(db) {
  const counts = [];
  for (const [label, model] of CLEAR_ORDER) {
    const count = await db.collection(model.collection.name).countDocuments();
    if (count > 0) counts.push({ label, collection: model.collection.name, count });
  }

  return counts;
}

/**
 * Clears the demo database and seeds it again.
 *
 * Returns `{ deleted: false, plan }` when it was not confirmed: nothing was
 * touched, and the plan is what the caller prints. Returns the deleted counts
 * and the orphan check when it ran.
 */
export async function resetDemoData({
  confirmed = false,
  uri,
  seed = true,
  log = console.log,
} = {}) {
  const config = loadConfig();
  const target = uri ? { ...config, db: { ...config.db, uri } } : config;
  const logger = createLogger({ ...target, log: { level: 'silent', pretty: false } });

  if (target.env === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to reset: NODE_ENV is production.');
  }

  // A caller that already holds the connection (a test) keeps it.
  const ownsConnection = mongoose.connection.readyState !== 1;
  if (ownsConnection) await connectDatabase(target, logger);

  try {
    const db = mongoose.connection.db;
    const accounts = await User.find({}).select('email').lean();
    const foreign = accounts.filter((user) => !String(user.email).endsWith(DEMO_DOMAIN));

    if (foreign.length > 0) {
      throw new Error(
        `Refusing to reset: ${foreign.length} account(s) in "${db.databaseName}" are not demo ` +
          `accounts (first: ${foreign[0].email}). Point this at a demo database.`,
      );
    }

    const plan = await countsByCollection(db);
    const total = plan.reduce((sum, entry) => sum + entry.count, 0);

    log(`Database: ${db.databaseName} (${accounts.length} demo accounts)`);
    log(
      total === 0
        ? 'Nothing to clear: the database is already empty.'
        : `This would delete ${total} rows:\n${plan.map((entry) => `  ${entry.count} ${entry.label}`).join('\n')}`,
    );

    if (!confirmed) {
      log('\nNothing was deleted. Run it again with --yes to go ahead.');
      return { deleted: false, plan, total };
    }

    const deleted = [];
    for (const [label, model] of CLEAR_ORDER) {
      const { deletedCount } = await db.collection(model.collection.name).deleteMany({});
      if (deletedCount > 0) deleted.push({ label, count: deletedCount });
    }

    const left = await countsByCollection(db);
    if (left.length > 0) {
      throw new Error(
        `Refusing to seed: ${left.map((entry) => `${entry.count} ${entry.label}`).join(', ')} survived the clear.`,
      );
    }

    log(`Cleared ${deleted.reduce((sum, entry) => sum + entry.count, 0)} rows.`);

    if (!seed) return { deleted: true, deletedRows: deleted, seeded: false };

    // The seed runs as its own process: it connects, writes and closes on its
    // own terms, with no session state left over from the deletes above.
    log('Writing the demo catalogue again...');
    const seedPath = fileURLToPath(new URL('./seed.js', import.meta.url));
    const result = spawnSync(process.execPath, [seedPath], {
      stdio: 'inherit',
      env: { ...process.env, MONGODB_URI: uri ?? process.env.MONGODB_URI },
    });

    if (result.status !== 0) throw new Error(`The seed exited with ${result.status}`);

    const orphans = await findOrphans(db);
    if (orphans.length > 0) {
      throw new Error(
        `The reset left ${orphans.length} dangling reference(s): ` +
          orphans
            .slice(0, 5)
            .map((orphan) => `${orphan.collection}.${orphan.field} -> ${orphan.missing}`)
            .join(', '),
      );
    }

    log('No dangling references: every id a row points at still exists.');
    return { deleted: true, deletedRows: deleted, seeded: true, orphans: 0 };
  } finally {
    if (ownsConnection) {
      await disconnectDatabase(logger);
      await mongoose.connection.close().catch(() => {});
    }
  }
}

const invokedDirectly = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (invokedDirectly) {
  const confirmed = process.argv.includes('--yes') || process.argv.includes('-y');

  resetDemoData({ confirmed })
    .then((result) => {
      if (!result.deleted) process.exitCode = 1;
    })
    .catch((error) => {
      console.error('Reset failed:', error.message);
      process.exitCode = 1;
    });
}
