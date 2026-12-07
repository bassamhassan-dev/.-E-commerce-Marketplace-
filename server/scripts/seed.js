import mongoose from 'mongoose';

import { loadConfig } from '../src/infrastructure/config/index.js';
import { createLogger } from '../src/infrastructure/logger/index.js';
import { connectDatabase, disconnectDatabase } from '../src/infrastructure/database/connection.js';
import { Category } from '../src/modules/category/category.model.js';
import { InventoryMovement } from '../src/modules/inventory/inventory.model.js';
import { DealBlock, DEAL_SOURCE } from '../src/modules/merch/deal-block.model.js';
import { Promo, PROMO_PLACEMENT } from '../src/modules/merch/promo.model.js';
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

import { CATEGORIES, PRODUCTS, STORES } from './seed-data.js';

/**
 * A demo dataset, so a fresh clone shows a storefront on the first run: one
 * admin, one customer, three approved sellers, each running one shop with one
 * coherent range, three top-level categories with children under each, and 26
 * published products spread so that no root category is empty.
 *
 *   npm run seed
 *
 * It is safe to run twice: if the demo admin already exists it stops and says so.
 *
 * Prices are integer piasters (1 EGP = 100 piasters). `compareAtPrice` is the
 * crossed-out price a discount badge is built from; it is a real field on the
 * variant, not a display trick, and it is never lower than the price.
 *
 * Every product's photo is the thing it sells: a headphone photo on a pair of
 * headphones, a watch photo on a watch. The images are either CC0 stock photos
 * from StockSnap (referenced by URL) or the repo's own product shots under
 * client/public/img. Nothing here is a placeholder standing in for something
 * else, and a product with no honest photo was dropped rather than dressed in
 * a wrong one.
 */
const ADMIN = { name: 'Admin', email: 'admin@example.com', password: 'Admin12345' };
const CUSTOMER = { name: 'Bassam', email: 'customer@example.com', password: 'Customer12345' };
/** Every demo shop signs in with the same password; only the email differs. */
const SELLER_PASSWORD = 'Seller12345';
/**
 * The tree, the shops and the products are data in `seed-data.js`; this file is
 * only the writing. A product carries its child category's slug, and its photo
 * is one of that child's verified photos.
 */
function shippingRates() {
  return Object.fromEntries(
    GOVERNORATE_SLUGS.map((slug) => [slug, slug === 'cairo' ? 3000 : 6000]),
  );
}

/**
 * The promo rail and the merchandising shelves are admin data too, so the seed
 * writes them the way the admin screens will: one row per card, one row per
 * shelf, and the shelf points at a card. Nothing on the storefront keeps its own
 * written copy of this.
 */
const PROMOS = [
  {
    key: 'kitchen',
    order: 1,
    tone: 'ink',
    image: '/img/hero-home.jpg',
    alt: 'أدوات مطبخ وأجهزة منزلية',
    kicker: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' },
    title: { ar: 'بيتك أهدى وأرتب', en: 'A calmer home' },
    sub: { ar: 'أدوات وأجهزة تفرق في يومك', en: 'Tools and appliances that make a difference' },
    target: { kind: 'category', slug: 'home-kitchen' },
  },
  {
    key: 'coffee',
    order: 2,
    tone: 'gold',
    image: '/img/f-carafe.jpg',
    alt: 'ترمس قهوة زجاجي',
    kicker: { ar: 'ركن القهوة', en: 'The coffee corner' },
    title: { ar: 'قهوة الصبح على أصولها', en: 'Mornings, properly' },
    sub: { ar: 'ترمس وماكينة وكوباية تليق بيك', en: 'A carafe, a machine, a cup worth it' },
    offer: { label: { ar: 'أسعار تبدأ من', en: 'From' }, value: { ar: '٢٤٩ ج.م', en: 'EGP 249' } },
    target: { kind: 'category', slug: 'home-kitchen' },
  },
  {
    key: 'sound',
    order: 3,
    tone: 'ink',
    image: '/img/p-headphones.jpg',
    alt: 'سماعات رأس',
    kicker: { ar: 'إلكترونيات', en: 'Electronics' },
    title: { ar: 'صوت نقي بلا ضجيج', en: 'Clean sound' },
    sub: { ar: 'سماعات وأجهزة صوت مختارة', en: 'Headphones and audio, picked' },
    target: { kind: 'category', slug: 'electronics' },
  },
  {
    key: 'cod',
    order: 4,
    tone: 'ink2',
    image: '/img/hero-tech.jpg',
    alt: 'أجهزة إلكترونية على مكتب',
    kicker: { ar: 'اطمن وانت بتشتري', en: 'Buy with ease' },
    title: { ar: 'استلم واتفرج قبل ما تدفع', en: 'Look first, pay after' },
    sub: { ar: 'الدفع عند الاستلام على كل الطلبات', en: 'Cash on delivery on every order' },
    offer: {
      label: { ar: 'الشحن', en: 'Delivery' },
      value: { ar: 'حسب المحافظة', en: 'By governorate' },
    },
  },
  {
    key: 'fashion',
    order: 5,
    tone: 'paper',
    image: '/img/hero-fashion.jpg',
    alt: 'أزياء',
    kicker: { ar: 'الأزياء والموضة', en: 'Fashion' },
    title: { ar: 'لوك تلبسه كل يوم', en: 'A look for every day' },
    sub: { ar: 'قطع سهلة ومريحة للشتا', en: 'Easy pieces for the cold' },
    target: { kind: 'category', slug: 'fashion' },
  },
  {
    key: 'gaming',
    order: 6,
    tone: 'link',
    image: '/img/p-controller.jpg',
    alt: 'ذراع تحكم',
    kicker: { ar: 'ألعاب الفيديو', en: 'Video games' },
    title: { ar: 'ليلتك مع الأصحاب', en: 'Your night, together' },
    sub: { ar: 'أذرع تحكم وإكسسوارات', en: 'Controllers and accessories' },
    target: { kind: 'category', slug: 'gaming' },
  },
  {
    /* Switched off, so the list shows the inactive mark on the screen he opens. */
    key: 'winter-off',
    order: 7,
    tone: 'ink2',
    image: '/img/hero-home.jpg',
    alt: 'أدوات منزلية',
    kicker: { ar: 'عرض الشتا', en: 'Winter' },
    title: { ar: 'عرض الشتا اللي فات', en: 'Last winter' },
    sub: { ar: 'قفلناه خلاص', en: 'Switched off' },
    target: { kind: 'category', slug: 'home-kitchen' },
    isActive: false,
  },
  {
    /* Still switched on, but its window closed, so the list shows the out-of-window mark. */
    key: 'eid-offer',
    order: 8,
    tone: 'gold',
    image: '/img/p-headphones.jpg',
    alt: 'سماعات رأس',
    kicker: { ar: 'عرض العيد', en: 'Eid' },
    title: { ar: 'عرض العيد خلص', en: 'Eid offer, over' },
    sub: { ar: 'المدة خلصت من أسبوع', en: 'Window closed a week ago' },
    target: { kind: 'category', slug: 'electronics' },
    startsAt: new Date(Date.now() - 40 * 86400000),
    endsAt: new Date(Date.now() - 7 * 86400000),
  },
];

/**
 * A shelf names a rule, not a list of products, so it follows the catalogue:
 * the server resolves it when the storefront asks. The discounts come from the
 * variants' own compareAtPrice.
 */
const DEAL_BLOCKS = [
  {
    key: 'new-arrivals',
    order: 0,
    title: { ar: 'وصل حديثاً', en: 'Just arrived' },
    query: { minDiscountPercent: 0, sort: 'newest', limit: 8 },
    promoKey: null,
  },
  {
    key: 'shop-by-category',
    order: 1,
    title: { ar: 'تسوّق حسب القسم', en: 'Shop by category' },
    kind: 'categories',
    categoryImages: [
      { slug: 'electronics', url: '/img/hero-tech.jpg' },
      { slug: 'fashion', url: '/img/hero-fashion.jpg' },
      { slug: 'home-kitchen', url: '/img/hero-home.jpg' },
      {
        slug: 'supermarket',
        url: 'https://cdn.stocksnap.io/img-thumbs/960w/sliced-fruit_BT8WAUNOSF.jpg',
      },
      {
        slug: 'beauty',
        url: 'https://cdn.stocksnap.io/img-thumbs/960w/beauty-makeup_MKGGIJ360Q.jpg',
      },
      {
        slug: 'sports',
        url: 'https://cdn.stocksnap.io/img-thumbs/960w/weights-fitness_3H89EH3WIJ.jpg',
      },
      {
        slug: 'baby',
        url: 'https://cdn.stocksnap.io/img-thumbs/960w/baby-clothes_Q2NLOOVQBU.jpg',
      },
      { slug: 'pets', url: 'https://cdn.stocksnap.io/img-thumbs/960w/dog-pet_68AC4CCD85.jpg' },
    ],
    categorySlugs: [
      'electronics',
      'fashion',
      'home-kitchen',
      'supermarket',
      'beauty',
      'sports',
      'baby',
      'pets',
    ],
    promoKey: null,
  },
  {
    key: 'stores',
    order: 2,
    title: { ar: 'المتاجر', en: 'Stores' },
    kind: 'stores',
    storeSlugs: [
      'al-noor-electronics',
      'dokkan-style',
      'dokkan-home',
      'dokkan-market',
      'dokkan-kids',
      'dokkan-pets',
    ],
    promoKey: null,
  },
  {
    key: 'electronics-shelf',
    order: 2,
    isActive: false,
    title: { ar: 'إلكترونيات مختارة', en: 'Picked electronics' },
    query: { categorySlug: 'electronics', minDiscountPercent: 0, sort: 'newest', limit: 6 },
    promoKey: 'sound',
  },
  {
    key: 'home-shelf',
    order: 3,
    isActive: false,
    title: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' },
    query: { categorySlug: 'home-kitchen', minDiscountPercent: 10, sort: 'price_desc', limit: 4 },
    promoKey: 'coffee',
  },
  {
    /* تخفيضات: every product with a real cut on a variant, deepest first. No
       deadline and no countdown: nothing here claims an offer ends at a time
       nobody set. */
    key: 'discounts',
    order: 4,
    title: { ar: 'تخفيضات', en: 'Discounts' },
    query: { minDiscountPercent: 10, sort: 'newest', limit: 8 },
    promoKey: null,
  },
  {
    /* أكبر خصومات: a shelf on the rule the catalogue already answers, so the
       ranking is the real cut on a real variant, not a list someone froze. */
    key: 'biggest-discounts',
    order: 3,
    title: { ar: 'أكبر خصومات', en: 'The biggest cuts' },
    query: { minDiscountPercent: 20, sort: 'newest', limit: 8 },
    promoKey: null,
  },
];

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

    // Encrypted exactly like the real onboarding route does it, so the seed
    // never leaves a plain text account number in the database.
    const payoutEncryption = createFieldEncryptor({ key: config.payout.encryptionKey });
    const shops = new Map();

    for (const shop of STORES) {
      const owner = await createUser({
        name: shop.name,
        email: shop.email,
        password: SELLER_PASSWORD,
        role: ROLES.SELLER,
        verified: true,
      });

      const profile = await SellerProfile.create({
        user: owner._id,
        status: 'approved',
        storeName: shop.name,
        storeSlug: shop.key,
        storeDescription: shop.description,
        phone: shop.phone,
        payoutMethod: {
          type: 'wallet',
          accountName: shop.name,
          accountNumber: payoutEncryption.encrypt(shop.phone),
        },
        termsAcceptedAt: new Date(),
        submittedAt: new Date(),
        reviewedAt: new Date(),
        reviewedBy: admin._id,
      });

      const store = await Store.create({
        owner: owner._id,
        profile: profile._id,
        name: shop.name,
        slug: shop.key,
        description: shop.description,
        phone: shop.phone,
        status: STORE_STATUS.ACTIVE,
        shippingRates: shippingRates(),
        shippingCompanies: [
          { name: 'Aramex', trackingUrlPattern: 'https://www.aramex.com/track/{tracking}' },
          { name: 'Bosta', trackingUrlPattern: 'https://bosta.co/tracking-shipment/{tracking}' },
        ],
        // The demo shops make the same promise the panel asks a real seller for:
        // a duration the checkout can show, and the courier they ship with.
        shippingDuration: { minDays: 2, maxDays: 5 },
        defaultShippingCompany: 'Aramex',
      });

      shops.set(shop.key, { store, owner });
    }

    const categories = new Map();
    const rootOf = new Map();
    const shopForRoot = new Map();

    for (const shop of STORES) {
      for (const root of shop.roots) shopForRoot.set(root, shop.key);
    }

    // The tree is data: two levels in the seed, written the same way the admin
    // screen writes a category, so the nav and the mega-menu read it and nothing
    // here is special-cased.
    for (const root of CATEGORIES) {
      const created = await Category.create({
        name: { ar: root.ar, en: root.en },
        slug: root.slug,
        depth: 0,
        isActive: true,
      });

      categories.set(root.slug, created);
      rootOf.set(root.slug, root.slug);

      for (const [slug, ar, en] of root.children) {
        const node = await Category.create({
          name: { ar, en },
          slug,
          parent: created._id,
          ancestors: [created._id],
          depth: 1,
          isActive: true,
        });

        categories.set(slug, node);
        rootOf.set(slug, root.slug);
      }
    }

    for (const [
      category,
      slug,
      sku,
      ar,
      en,
      description,
      price,
      compareAtPrice,
      stock,
      photo,
    ] of PRODUCTS) {
      const shop = shops.get(shopForRoot.get(rootOf.get(category)));

      // The photo is the row's own URL, and the row was written from the photo:
      // what is in the picture decides the name, not the other way round.
      const imageUrl = photo;
      const isPhoto = typeof imageUrl === 'string' && /^(https:\/\/|\/img\/)/.test(imageUrl);

      if (!shop) throw new Error(`No demo shop sells "${category}"`);
      if (!isPhoto) throw new Error(`No photo for "${category}" / ${slug}`);

      const product = await Product.create({
        store: shop.store._id,
        category: categories.get(category)._id,
        name: { ar, en },
        slug,
        description: { ar: description },
        images: [{ publicId: `seed/${slug}`, url: imageUrl, alt: ar }],
        variants: [
          {
            sku,
            attributes: {},
            price,
            ...(compareAtPrice ? { compareAtPrice } : {}),
            stock,
            isActive: true,
          },
        ],
        priceFrom: price,
        priceTo: price,
        status: PRODUCT_STATUS.PUBLISHED,
        publishedAt: new Date(),
      });

      await InventoryMovement.create({
        store: shop.store._id,
        product: product._id,
        variantId: product.variants[0]._id,
        sku,
        delta: stock,
        stockAfter: stock,
        reason: 'initial',
        note: 'Opening stock from the seed script',
        actor: shop.owner._id,
        actorRole: ROLES.SELLER,
      });
    }

    /* Promo cards and shelves are rows, exactly as the admin screen will write them. */
    const promosByKey = new Map();

    for (const card of PROMOS) {
      const promo = await Promo.create({
        key: card.key,
        placement: PROMO_PLACEMENT.RAIL,
        order: card.order,
        isActive: card.isActive ?? true,
        startsAt: card.startsAt ?? null,
        endsAt: card.endsAt ?? null,
        tone: card.tone,
        image: { url: card.image, alt: card.alt },
        kicker: card.kicker,
        title: card.title,
        sub: card.sub ?? null,
        offer: card.offer ?? null,
        target: card.target ?? null,
      });

      promosByKey.set(card.key, promo);
    }

    for (const block of DEAL_BLOCKS) {
      await DealBlock.create({
        key: block.key,
        order: block.order,
        isActive: block.isActive ?? true,
        title: block.title,
        kind: block.kind ?? 'products',
        categorySlugs: block.categorySlugs ?? [],
        categoryImages: block.categoryImages ?? [],
        storeSlugs: block.storeSlugs ?? [],
        source: DEAL_SOURCE.QUERY,
        query: block.query,
        promo: promosByKey.get(block.promoKey)?._id ?? null,
      });
    }

    console.log('Seeded:');
    console.log(`  admin     ${ADMIN.email} / ${ADMIN.password}`);
    console.log(`  customer  ${CUSTOMER.email} / ${CUSTOMER.password}`);

    for (const shop of STORES) {
      console.log(`  seller    ${shop.email} / ${SELLER_PASSWORD}  (store: ${shop.key})`);
    }

    console.log(
      `  ${CATEGORIES.length} root categories, ${categories.size} categories in all, ${PRODUCTS.length} published products`,
    );
    console.log(`  ${PROMOS.length} promo cards, ${DEAL_BLOCKS.length} deal blocks`);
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
