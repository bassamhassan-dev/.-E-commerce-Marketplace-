import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { Category } from '../src/modules/category/category.model.js';
import { InventoryMovement } from '../src/modules/inventory/inventory.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { PRODUCT_STATUS } from '../src/modules/product/product.states.js';
import { SellerProfile } from '../src/modules/seller/seller-profile.model.js';
import { STORE_STATUS } from '../src/modules/seller/seller.states.js';
import { Store } from '../src/modules/seller/store.model.js';
import { User } from '../src/modules/user/user.model.js';
import { ROLES } from '../src/shared/constants/index.js';
import { createFieldEncryptor } from '../src/shared/crypto/field-encryption.js';
import { GOVERNORATE_SLUGS } from '../src/shared/geo/governorates.js';
import { hashPassword } from '../src/shared/utils/password.js';

/**
 * A demo dataset, so a fresh clone shows something on the first run: one admin,
 * one customer, one approved seller with a store that ships everywhere, one
 * category and two published products.
 *
 *   npm run seed
 *
 * It is safe to run twice: if the demo admin already exists it stops and says so.
 */
const ADMIN = { name: 'Admin', email: 'admin@example.com', password: 'Admin12345' };
const CUSTOMER = { name: 'Bassam', email: 'customer@example.com', password: 'Customer12345' };
const SELLER = { name: 'Cairo Books', email: 'seller@example.com', password: 'Seller12345' };

const IMAGE = 'https://res.cloudinary.com/demo/image/upload/sample.jpg';

function shippingRates() {
  return Object.fromEntries(
    GOVERNORATE_SLUGS.map((slug) => [slug, slug === 'cairo' ? 3000 : 6000]),
  );
}

async function createUser({ name, email, password, role, verified }) {
  return User.create({
    name,
    email,
    role,
    passwordHash: await hashPassword(password, 6),
    ...(verified ? { emailVerifiedAt: new Date() } : {}),
  });
}

async function seed() {
  const config = loadConfig();
  const logger = createLogger({ ...config, log: { level: 'silent', pretty: false } });

  await connectDatabase(config, logger);

  try {
    const existing = await User.findOne({ email: ADMIN.email });

    if (existing) {
      console.log(`Already seeded: ${ADMIN.email} exists. Nothing was changed.`);
      return;
    }

    const admin = await createUser({ ...ADMIN, role: ROLES.ADMIN, verified: true });
    const customer = await createUser({ ...CUSTOMER, role: ROLES.CUSTOMER, verified: true });
    const seller = await createUser({ ...SELLER, role: ROLES.SELLER, verified: true });

    const profile = await SellerProfile.create({
      user: seller._id,
      status: 'approved',
      storeName: 'Cairo Books',
      storeSlug: 'cairo-books',
      storeDescription: 'كتب عربية وإنجليزية، وتوصيل لكل محافظات مصر',
      phone: '01012345678',
      payoutMethod: {
        type: 'wallet',
        accountName: 'Cairo Books',
        // Encrypted exactly like the real onboarding route does it, so the seed
        // never leaves a plain text account number in the database.
        accountNumber: createFieldEncryptor({ key: config.payout.encryptionKey }).encrypt(
          '01012345678',
        ),
      },
      termsAcceptedAt: new Date(),
      submittedAt: new Date(),
      reviewedAt: new Date(),
      reviewedBy: admin._id,
    });

    const store = await Store.create({
      owner: seller._id,
      profile: profile._id,
      name: 'Cairo Books',
      slug: 'cairo-books',
      description: 'كتب عربية وإنجليزية، وتوصيل لكل محافظات مصر',
      phone: '01012345678',
      status: STORE_STATUS.ACTIVE,
      shippingRates: shippingRates(),
      shippingCompanies: [
        { name: 'Aramex', trackingUrlPattern: 'https://www.aramex.com/track/{tracking}' },
      ],
    });

    const category = await Category.create({
      name: { ar: 'إلكترونيات', en: 'Electronics' },
      slug: 'electronics',
      depth: 0,
      isActive: true,
    });

    const products = [
      {
        name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
        description: { ar: 'سماعة بلوتوث ببطارية طويلة وتوصيل سريع', en: 'Bluetooth headphones' },
        slug: 'wireless-headphones',
        price: 120_000,
        sku: 'HP-BLACK',
        stock: 10,
      },
      {
        name: { ar: 'شاحن سريع', en: 'Fast charger' },
        description: { ar: 'شاحن ٢٠ وات بكابل تايب سي', en: '20W charger with a USB-C cable' },
        slug: 'fast-charger',
        price: 45_000,
        sku: 'CH-20W',
        stock: 25,
      },
    ];

    for (const item of products) {
      const product = await Product.create({
        store: store._id,
        category: category._id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        images: [{ publicId: `seed/${item.slug}`, url: IMAGE }],
        variants: [
          {
            sku: item.sku,
            attributes: { color: 'black' },
            price: item.price,
            stock: item.stock,
            isActive: true,
          },
        ],
        priceFrom: item.price,
        priceTo: item.price,
        status: PRODUCT_STATUS.PUBLISHED,
        publishedAt: new Date(),
      });

      await InventoryMovement.create({
        store: store._id,
        product: product._id,
        variantId: product.variants[0]._id,
        sku: item.sku,
        delta: item.stock,
        stockAfter: item.stock,
        reason: 'initial',
        note: 'Opening stock from the seed script',
        actor: seller._id,
        actorRole: ROLES.SELLER,
      });
    }

    console.log('Seeded:');
    console.log(`  admin     ${ADMIN.email} / ${ADMIN.password}`);
    console.log(`  customer  ${CUSTOMER.email} / ${CUSTOMER.password}`);
    console.log(`  seller    ${SELLER.email} / ${SELLER.password}  (store: cairo-books)`);
    console.log('  1 category, 2 published products');
    console.log(`\nBase URL: http://localhost:${config.port}${config.apiPrefix}`);
    console.log(`Customer id: ${customer._id}`);
  } finally {
    await disconnectDatabase(logger);
    await mongoose.connection.close().catch(() => {});
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});
