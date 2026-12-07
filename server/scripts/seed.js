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
 * A demo dataset, so a fresh clone shows a storefront on the first run: one
 * admin, one customer, one approved seller with a store that ships everywhere,
 * four categories and twelve published products.
 *
 *   npm run seed
 *
 * It is safe to run twice: if the demo admin already exists it stops and says so.
 *
 * Prices are integer piasters (1 EGP = 100 piasters). `compareAtPrice` is the
 * crossed-out price a discount badge is built from; it is a real field on the
 * variant, not a display trick, and it is never lower than the price.
 *
 * The photos are CC0 stock photos from StockSnap, referenced by URL. They are
 * free to use and need no key or upload step, so seeding works without
 * Cloudinary configured.
 */
const ADMIN = { name: 'Admin', email: 'admin@example.com', password: 'Admin12345' };
const CUSTOMER = { name: 'Bassam', email: 'customer@example.com', password: 'Customer12345' };
const SELLER = { name: 'Cairo Books', email: 'seller@example.com', password: 'Seller12345' };

const PHOTO = (id) => `https://cdn.stocksnap.io/img-thumbs/960w/${id}.jpg`;

const CATEGORIES = [
  { slug: 'electronics', name: { ar: 'إلكترونيات', en: 'Electronics' } },
  { slug: 'fashion', name: { ar: 'أزياء وموضة', en: 'Fashion & Style' } },
  { slug: 'home-kitchen', name: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' } },
  { slug: 'gaming', name: { ar: 'ألعاب الفيديو', en: 'Video Games' } },
];

const PRODUCTS = [
  {
    category: 'electronics',
    slug: 'wireless-headphones',
    sku: 'HP-BLACK',
    name: { ar: 'سماعة لاسلكية', en: 'Wireless Headphones' },
    description: {
      ar: 'سماعة بلوتوث بعزل للضجيج وبطارية تدوم طول اليوم، ووسائد مريحة للاستخدام الطويل.',
      en: 'Bluetooth headphones with noise isolation, all-day battery and comfortable ear cushions.',
    },
    price: 120_000,
    compareAtPrice: 165_000,
    stock: 24,
    photo: 'NOLZXJLYKF',
    alt: 'سماعة لاسلكية سوداء',
  },
  {
    category: 'electronics',
    slug: 'smartwatch',
    sku: 'SW-42MM',
    name: { ar: 'ساعة ذكية', en: 'Smartwatch' },
    description: {
      ar: 'ساعة ذكية بشاشة ملونة، تتبع للنشاط والخطوات ونبضات القلب، وإشعارات الموبايل على معصمك.',
      en: 'A smartwatch with a colour display, activity and heart-rate tracking, and phone notifications.',
    },
    price: 349_900,
    compareAtPrice: 420_000,
    stock: 12,
    photo: '6EMBFCXU0J',
    alt: 'ساعة ذكية بإطار أسود',
  },
  {
    category: 'electronics',
    slug: 'bluetooth-speaker',
    sku: 'SP-MINI',
    name: { ar: 'مكبر صوت بلوتوث', en: 'Bluetooth Speaker' },
    description: {
      ar: 'مكبر صوت صغير الحجم بصوت قوي، مقاوم للرشاش، وبطارية تكفي ١٢ ساعة تشغيل.',
      en: 'A small speaker with a big sound, splash resistance and a twelve-hour battery.',
    },
    price: 89_900,
    compareAtPrice: null,
    stock: 40,
    photo: 'DJFEUF4EV6',
    alt: 'مكبر صوت بلوتوث صغير',
  },
  {
    category: 'fashion',
    slug: 'leather-jacket',
    sku: 'JK-BROWN-M',
    name: { ar: 'جاكيت جلد طبيعي', en: 'Leather Jacket' },
    description: {
      ar: 'جاكيت جلد طبيعي بقصة كلاسيكية، بطانة قطنية، وسحاب معدني متين.',
      en: 'A classic-cut leather jacket with a cotton lining and a sturdy metal zip.',
    },
    price: 275_000,
    compareAtPrice: 350_000,
    stock: 8,
    photo: 'DK118BUX57',
    alt: 'جاكيت جلد بني',
  },
  {
    category: 'fashion',
    slug: 'sneakers',
    sku: 'SN-RED-42',
    name: { ar: 'حذاء رياضي', en: 'Sneakers' },
    description: {
      ar: 'حذاء رياضي خفيف بنعل مرن مناسب للمشي والجري اليومي، ومقاسات من ٤٠ لـ ٤٤.',
      en: 'Lightweight sneakers with a flexible sole for everyday walking and running.',
    },
    price: 145_000,
    compareAtPrice: 180_000,
    stock: 30,
    photo: '53ZL5GR6DC',
    alt: 'حذاء رياضي أحمر',
  },
  {
    category: 'fashion',
    slug: 'sunglasses',
    sku: 'SG-YELLOW',
    name: { ar: 'نظارة شمسية', en: 'Sunglasses' },
    description: {
      ar: 'نظارة شمسية بعدسات مضادة للأشعة فوق البنفسجية وإطار خفيف.',
      en: 'Sunglasses with UV-protective lenses and a lightweight frame.',
    },
    price: 65_000,
    compareAtPrice: null,
    stock: 18,
    photo: 'EVAARS1W4M',
    alt: 'نظارة شمسية صفراء',
  },
  {
    category: 'home-kitchen',
    slug: 'espresso-machine',
    sku: 'CF-ESPRESSO',
    name: { ar: 'ماكينة إسبريسو', en: 'Espresso Machine' },
    description: {
      ar: 'ماكينة إسبريسو منزلية بضغط ١٥ بار، ميزان حرارة ثابت، وذراع بخار لتحضير اللاتيه.',
      en: 'A home espresso machine with 15-bar pressure, steady temperature and a steam wand.',
    },
    price: 1_290_000,
    compareAtPrice: 1_550_000,
    stock: 5,
    photo: 'T2DS9PUWRZ',
    alt: 'ماكينة إسبريسو',
  },
  {
    category: 'home-kitchen',
    slug: 'copper-cookware-set',
    sku: 'CW-COPPER-5',
    name: { ar: 'طقم حلل نحاسي', en: 'Copper Cookware Set' },
    description: {
      ar: 'طقم حلل نحاسي من ٥ قطع بتوزيع حرارة متساوي، مناسب لكل أنواع البوتاجاز.',
      en: 'A five-piece copper cookware set with even heat distribution.',
    },
    price: 430_000,
    compareAtPrice: null,
    stock: 7,
    photo: 'F7RKY3X1DF',
    alt: 'طقم حلل نحاسي',
  },
  {
    category: 'home-kitchen',
    slug: 'table-lamp',
    sku: 'LP-DESK',
    name: { ar: 'لمبة طاولة', en: 'Table Lamp' },
    description: {
      ar: 'لمبة طاولة بتصميم بسيط وإضاءة دافئة، وذراع قابل للتوجيه.',
      en: 'A table lamp with a simple shape, warm light and an adjustable arm.',
    },
    price: 115_000,
    compareAtPrice: 140_000,
    stock: 22,
    photo: '6QHJ61570D',
    alt: 'لمبة طاولة',
  },
  {
    category: 'gaming',
    slug: 'game-controller',
    sku: 'GC-BTN',
    name: { ar: 'دراع تحكم للألعاب', en: 'Game Controller' },
    description: {
      ar: 'دراع تحكم بزرارات دقيقة واهتزاز مزدوج، يعمل مع الكمبيوتر وأجهزة الألعاب.',
      en: 'A controller with precise buttons and dual vibration, for PC and consoles.',
    },
    price: 195_000,
    compareAtPrice: 230_000,
    stock: 15,
    photo: 'B3FJDNOAMI',
    alt: 'دراع تحكم للألعاب',
  },
  {
    category: 'gaming',
    slug: 'mechanical-keyboard',
    sku: 'KB-MECH-RED',
    name: { ar: 'كيبورد ميكانيكال', en: 'Mechanical Keyboard' },
    description: {
      ar: 'كيبورد ميكانيكال بمفاتيح حمراء وإضاءة خلفية، مناسب للألعاب والكتابة الطويلة.',
      en: 'A mechanical keyboard with red switches and backlight, for gaming and long typing.',
    },
    price: 285_000,
    compareAtPrice: null,
    stock: 10,
    photo: 'TCSL0ZGITJ',
    alt: 'كيبورد ميكانيكال',
  },
  {
    category: 'gaming',
    slug: 'vr-headset',
    sku: 'VR-HEADSET',
    name: { ar: 'سماعة واقع افتراضي', en: 'VR Headset' },
    description: {
      ar: 'نظارة واقع افتراضي بعدسات عالية الوضوح وتتبع حركة، ومعاها دراع تحكم.',
      en: 'A VR headset with high-clarity lenses, motion tracking and a controller.',
    },
    price: 1_850_000,
    compareAtPrice: 2_100_000,
    stock: 4,
    photo: 'PFHFKXTMYD',
    alt: 'سماعة واقع افتراضي',
  },
];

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

    const categories = new Map();

    for (const category of CATEGORIES) {
      const created = await Category.create({
        name: category.name,
        slug: category.slug,
        depth: 0,
        isActive: true,
      });

      categories.set(category.slug, created);
    }

    for (const item of PRODUCTS) {
      const product = await Product.create({
        store: store._id,
        category: categories.get(item.category)._id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        images: [{ publicId: `seed/${item.slug}`, url: PHOTO(item.photo), alt: item.alt }],
        variants: [
          {
            sku: item.sku,
            attributes: {},
            price: item.price,
            ...(item.compareAtPrice ? { compareAtPrice: item.compareAtPrice } : {}),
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
    console.log(`  ${CATEGORIES.length} categories, ${PRODUCTS.length} published products`);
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
