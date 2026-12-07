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
/**
 * Four demo shops, so the storefront is a marketplace and not one seller with
 * every aisle. `roots` is which top-level categories each shop sells in; a
 * product belongs to the shop that owns its root category.
 */
const STORES = [
  {
    key: 'al-noor-electronics',
    name: 'النور إلكترونيكس',
    email: 'seller@example.com',
    password: 'Seller12345',
    phone: '01012345678',
    description: 'سماعات ولابتوبات وإكسسوارات، بضمان محلي وتوصيل لكل المحافظات',
    roots: ['electronics'],
  },
  {
    key: 'dokkan-style',
    name: 'دكان ستايل',
    email: 'seller2@example.com',
    password: 'Seller12345',
    phone: '01023456789',
    description: 'أحذية وشنط وساعات ونظارات، تشكيلة واحدة لكل يوم',
    roots: ['fashion'],
  },
  {
    key: 'dokkan-home',
    name: 'بيت دكان',
    email: 'seller3@example.com',
    password: 'Seller12345',
    phone: '01034567890',
    description: 'أجهزة وأدوات للمطبخ، وقهوة ومشروبات للبيت',
    roots: ['home-kitchen'],
  },
];

const CATEGORIES = [
  {
    slug: 'electronics',
    name: { ar: 'إلكترونيات', en: 'Electronics' },
    children: [
      { slug: 'headphones', name: { ar: 'سماعات', en: 'Headphones' } },
      { slug: 'laptops', name: { ar: 'لابتوبات', en: 'Laptops' } },
      { slug: 'accessories', name: { ar: 'إكسسوارات', en: 'Accessories' } },
      { slug: 'smartwatches', name: { ar: 'ساعات ذكية', en: 'Smartwatches' } },
    ],
  },
  {
    slug: 'fashion',
    name: { ar: 'أزياء وموضة', en: 'Fashion & Style' },
    children: [
      { slug: 'shoes', name: { ar: 'أحذية', en: 'Shoes' } },
      { slug: 'bags', name: { ar: 'شنط', en: 'Bags' } },
      { slug: 'watches', name: { ar: 'ساعات', en: 'Watches' } },
      { slug: 'men', name: { ar: 'رجالي', en: 'Men' } },
      { slug: 'women', name: { ar: 'حريمي', en: 'Women' } },
    ],
  },
  {
    slug: 'home-kitchen',
    name: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' },
    children: [
      { slug: 'appliances', name: { ar: 'أجهزة منزلية', en: 'Appliances' } },
      { slug: 'kitchen-tools', name: { ar: 'أدوات مطبخ', en: 'Kitchen tools' } },
      { slug: 'coffee-drinks', name: { ar: 'قهوة ومشروبات', en: 'Coffee & drinks' } },
      { slug: 'decor', name: { ar: 'ديكور', en: 'Decor' } },
    ],
  },
];

const PRODUCTS = [
  {
    category: 'headphones',
    slug: 'wireless-headphones',
    sku: 'HP-BLACK',
    name: { ar: 'سماعة لاسلكية', en: 'Wireless headphones' },
    description: {
      ar: 'سماعة بلوتوث بعزل للضجيج وبطارية تدوم طول اليوم، ووسائد مريحة للاستخدام الطويل.',
      en: 'Bluetooth headphones with noise isolation, all-day battery and comfortable ear cushions.',
    },
    price: 120000,
    compareAtPrice: 165000,
    stock: 18,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/NOLZXJLYKF.jpg',
    alt: 'سماعة رأس لاسلكية',
  },
  {
    category: 'headphones',
    slug: 'wireless-earbuds',
    sku: 'EB-WHITE',
    name: { ar: 'إيربودز لاسلكية', en: 'Wireless earbuds' },
    description: {
      ar: 'إيربودز بصندوق شحن صغير، وصوت واضح للمكالمات والموسيقى.',
      en: 'Earbuds with a small charging case and clear sound for calls and music.',
    },
    price: 65000,
    compareAtPrice: null,
    stock: 30,
    image: '/img/p-earbuds.jpg',
    alt: 'إيربودز لاسلكية',
  },
  {
    category: 'headphones',
    slug: 'wired-headset',
    sku: 'HS-WIRED',
    name: { ar: 'سماعة رأس سلكية', en: 'Wired headset' },
    description: {
      ar: 'سماعة رأس بكابل مجدول وميكروفون، للاجتماعات والاستخدام اليومي.',
      en: 'A wired headset with a braided cable and a microphone, for calls and every day.',
    },
    price: 45000,
    compareAtPrice: null,
    stock: 25,
    image: '/img/p-headphones.jpg',
    alt: 'سماعة رأس سلكية',
  },
  {
    category: 'headphones',
    slug: 'bluetooth-speaker',
    sku: 'SP-BT',
    name: { ar: 'مكبر صوت بلوتوث', en: 'Bluetooth speaker' },
    description: {
      ar: 'مكبر صوت صغير الحجم بصوت قوي، مقاوم للرشاش، وبطارية تكفي ١٢ ساعة تشغيل.',
      en: 'A small speaker with a big sound, splash resistance and a twelve-hour battery.',
    },
    price: 89900,
    compareAtPrice: 99900,
    stock: 22,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/DJFEUF4EV6.jpg',
    alt: 'مكبر صوت بلوتوث',
  },
  {
    category: 'laptops',
    slug: 'laptop-14',
    sku: 'LP-14',
    name: { ar: 'لابتوب ١٤ بوصة', en: 'Laptop 14-inch' },
    description: {
      ar: 'لابتوب ١٤ بوصة بمعالج رباعي النواة وذاكرة ٨ جيجا، مناسب للعمل والدراسة.',
      en: 'A 14-inch laptop with a quad-core processor and 8GB of memory, for work and study.',
    },
    price: 2450000,
    compareAtPrice: 2790000,
    stock: 6,
    image: '/img/p-laptop.jpg',
    alt: 'لابتوب',
  },
  {
    category: 'accessories',
    slug: 'mechanical-keyboard',
    sku: 'KB-MECH',
    name: { ar: 'كيبورد ميكانيكال', en: 'Mechanical keyboard' },
    description: {
      ar: 'كيبورد ميكانيكال بمفاتيح حمراء وإضاءة خلفية، مناسب للألعاب والكتابة الطويلة.',
      en: 'A mechanical keyboard with red switches and backlight, for gaming and long typing.',
    },
    price: 285000,
    compareAtPrice: null,
    stock: 14,
    image: '/img/p-keyboard.jpg',
    alt: 'كيبورد ميكانيكال',
  },
  {
    category: 'accessories',
    slug: 'game-controller',
    sku: 'GC-BTN',
    name: { ar: 'دراع تحكم', en: 'Game controller' },
    description: {
      ar: 'دراع تحكم بزرارات دقيقة واهتزاز مزدوج، يعمل مع الكمبيوتر وأجهزة الألعاب.',
      en: 'A controller with precise buttons and dual vibration, for PC and consoles.',
    },
    price: 195000,
    compareAtPrice: 230000,
    stock: 16,
    image: '/img/p-controller.jpg',
    alt: 'دراع تحكم',
  },
  {
    category: 'accessories',
    slug: 'vr-headset',
    sku: 'VR-ONE',
    name: { ar: 'نظارة واقع افتراضي', en: 'VR headset' },
    description: {
      ar: 'نظارة واقع افتراضي بعدستين متحركتين وسماعات مدمجة، تعمل مع الكمبيوتر.',
      en: 'A VR headset with adjustable lenses and built-in audio, for PC.',
    },
    price: 2100000,
    compareAtPrice: null,
    stock: 4,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/PFHFKXTMYD.jpg',
    alt: 'نظارة واقع افتراضي',
  },
  {
    category: 'smartwatches',
    slug: 'smartwatch',
    sku: 'SW-42',
    name: { ar: 'ساعة ذكية', en: 'Smartwatch' },
    description: {
      ar: 'ساعة ذكية بشاشة ٤٢ مم، تتبع الخطوات والنوم وإشعارات الموبايل.',
      en: 'A smartwatch with a 42mm screen, step and sleep tracking and phone notifications.',
    },
    price: 320000,
    compareAtPrice: 380000,
    stock: 12,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/6EMBFCXU0J.jpg',
    alt: 'ساعة ذكية',
  },
  {
    category: 'shoes',
    slug: 'sneakers-leather',
    sku: 'SN-LEATHER',
    name: { ar: 'سنيكرز جلد', en: 'Leather sneakers' },
    description: {
      ar: 'سنيكرز جلد طبيعي بنعل مطاطي مريح، مقاسات من ٤٠ لـ ٤٥.',
      en: 'Leather sneakers with a comfortable rubber sole, sizes 40 to 45.',
    },
    price: 95000,
    compareAtPrice: null,
    stock: 20,
    image: '/img/f-sneaker-brown.jpg',
    alt: 'سنيكرز جلد',
  },
  {
    category: 'shoes',
    slug: 'sneakers-white',
    sku: 'SN-WHITE',
    name: { ar: 'سنيكرز أبيض', en: 'White sneakers' },
    description: {
      ar: 'سنيكرز أبيض بتصميم بسيط يناسب كل يوم، مقاسات من ٣٩ لـ ٤٤.',
      en: 'Simple white sneakers for every day, sizes 39 to 44.',
    },
    price: 89000,
    compareAtPrice: 110000,
    stock: 24,
    image: '/img/p-sneaker-white.jpg',
    alt: 'سنيكرز أبيض',
  },
  {
    category: 'shoes',
    slug: 'sneakers-pastel',
    sku: 'SN-PASTEL',
    name: { ar: 'سنيكرز باستيل', en: 'Pastel sneakers' },
    description: {
      ar: 'سنيكرز بلون هادي وخامة خفيفة، مناسب للصيف والمشي الطويل.',
      en: 'Light sneakers in a soft colour, for summer and long walks.',
    },
    price: 79000,
    compareAtPrice: null,
    stock: 18,
    image: '/img/p-sneaker-pastel.jpg',
    alt: 'سنيكرز باستيل',
  },
  {
    category: 'shoes',
    slug: 'running-shoes',
    sku: 'SN-RUN',
    name: { ar: 'حذاء جري', en: 'Running shoes' },
    description: {
      ar: 'حذاء جري بنعل مرن وتهوية من الأعلى، مقاسات من ٤٠ لـ ٤٥.',
      en: 'A running shoe with a flexible sole and a breathable upper, sizes 40 to 45.',
    },
    price: 130000,
    compareAtPrice: 160000,
    stock: 15,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/53ZL5GR6DC.jpg',
    alt: 'حذاء جري',
  },
  {
    category: 'bags',
    slug: 'handbag-coral',
    sku: 'BG-CORAL',
    name: { ar: 'شنطة يد', en: 'Handbag' },
    description: {
      ar: 'شنطة يد بحجم متوسط وحزام كتف قابل للفصل.',
      en: 'A medium handbag with a detachable shoulder strap.',
    },
    price: 62000,
    compareAtPrice: null,
    stock: 12,
    image: '/img/p-bag-coral.jpg',
    alt: 'شنطة يد',
  },
  {
    category: 'bags',
    slug: 'tote-black',
    sku: 'BG-BLACK',
    name: { ar: 'شنطة توت', en: 'Tote bag' },
    description: {
      ar: 'شنطة توت سوداء واسعة، تسع لابتوب ١٤ بوصة.',
      en: 'A wide black tote that fits a 14-inch laptop.',
    },
    price: 78000,
    compareAtPrice: null,
    stock: 10,
    image: '/img/f-bag-black.jpg',
    alt: 'شنطة توت',
  },
  {
    category: 'watches',
    slug: 'watch-automatic',
    sku: 'WT-AUTO',
    name: { ar: 'ساعة أوتوماتيك', en: 'Automatic watch' },
    description: {
      ar: 'ساعة أوتوماتيك بحركة ميكانيكية وسوار ستانلس، مقاومة للماء ٥٠ متر.',
      en: 'An automatic watch with a mechanical movement and a steel bracelet, 50m water resistant.',
    },
    price: 540000,
    compareAtPrice: 620000,
    stock: 5,
    image: '/img/p-watch-auto.jpg',
    alt: 'ساعة أوتوماتيك',
  },
  {
    category: 'watches',
    slug: 'watch-leather',
    sku: 'WT-LEATHER',
    name: { ar: 'ساعة بسوار جلد', en: 'Leather strap watch' },
    description: {
      ar: 'ساعة بسوار جلد طبيعي ومينا بسيط، للاستخدام اليومي.',
      en: 'A watch with a leather strap and a clean dial, for every day.',
    },
    price: 380000,
    compareAtPrice: null,
    stock: 7,
    image: '/img/p-watch-leather.jpg',
    alt: 'ساعة بسوار جلد',
  },
  {
    category: 'watches',
    slug: 'watch-classic',
    sku: 'WT-CLASSIC',
    name: { ar: 'ساعة كلاسيك', en: 'Classic watch' },
    description: {
      ar: 'ساعة كلاسيك بمينا أسود وسوار معدني رفيع.',
      en: 'A classic watch with a black dial and a slim metal bracelet.',
    },
    price: 290000,
    compareAtPrice: null,
    stock: 9,
    image: '/img/f-watch-black.jpg',
    alt: 'ساعة كلاسيك',
  },
  {
    category: 'men',
    slug: 'leather-jacket',
    sku: 'JK-BROWN',
    name: { ar: 'جاكيت جلد', en: 'Leather jacket' },
    description: {
      ar: 'جاكيت جلد طبيعي بقصة كلاسيكية، بطانة قطنية، وسحاب معدني متين.',
      en: 'A leather jacket with a classic cut, cotton lining and a sturdy metal zip.',
    },
    price: 145000,
    compareAtPrice: null,
    stock: 8,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/DK118BUX57.jpg',
    alt: 'جاكيت جلد',
  },
  {
    category: 'women',
    slug: 'sunglasses',
    sku: 'SG-ONE',
    name: { ar: 'نظارة شمس', en: 'Sunglasses' },
    description: {
      ar: 'نظارة شمس بعدسات مستقطبة وحماية كاملة من الأشعة.',
      en: 'Sunglasses with polarised lenses and full UV protection.',
    },
    price: 45000,
    compareAtPrice: 55000,
    stock: 20,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/EVAARS1W4M.jpg',
    alt: 'نظارة شمس',
  },
  {
    category: 'appliances',
    slug: 'espresso-machine',
    sku: 'EM-ONE',
    name: { ar: 'ماكينة إسبريسو', en: 'Espresso machine' },
    description: {
      ar: 'ماكينة إسبريسو بضغط ١٥ بار ومبخر حليب، تسخن في أقل من دقيقة.',
      en: 'An espresso machine with 15-bar pressure and a milk steamer, ready in under a minute.',
    },
    price: 1550000,
    compareAtPrice: 1750000,
    stock: 5,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/T2DS9PUWRZ.jpg',
    alt: 'ماكينة إسبريسو',
  },
  {
    category: 'kitchen-tools',
    slug: 'coffee-carafe',
    sku: 'CF-CARAFE',
    name: { ar: 'ترمس قهوة', en: 'Coffee carafe' },
    description: {
      ar: 'ترمس قهوة زجاجي بفلتر ستانلس، يحفظ الحرارة ساعتين.',
      en: 'A glass coffee carafe with a steel filter that keeps heat for two hours.',
    },
    price: 24900,
    compareAtPrice: null,
    stock: 26,
    image: '/img/f-carafe.jpg',
    alt: 'ترمس قهوة',
  },
  {
    category: 'kitchen-tools',
    slug: 'copper-cookware-set',
    sku: 'CW-COPPER',
    name: { ar: 'طقم حلل نحاسي', en: 'Copper cookware set' },
    description: {
      ar: 'طقم حلل نحاسي من ٥ قطع بتوزيع حرارة متساوي، مناسب لكل أنواع البوتاجاز.',
      en: 'A five-piece copper cookware set with even heat distribution.',
    },
    price: 430000,
    compareAtPrice: null,
    stock: 6,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/F7RKY3X1DF.jpg',
    alt: 'طقم حلل نحاسي',
  },
  {
    category: 'coffee-drinks',
    slug: 'roasted-coffee-beans',
    sku: 'CF-BEANS',
    name: { ar: 'بن محمص ٥٠٠ جم', en: 'Roasted coffee beans 500g' },
    description: {
      ar: 'بن محمص متوسط التحميص، ٥٠٠ جم، مطحون أو حبوب.',
      en: 'Medium-roast coffee beans, 500g, whole or ground.',
    },
    price: 18000,
    compareAtPrice: null,
    stock: 40,
    image: '/img/f-beans.jpg',
    alt: 'بن محمص',
  },
  {
    category: 'coffee-drinks',
    slug: 'water-bottle',
    sku: 'BT-1L',
    name: { ar: 'زجاجة مياه ١ لتر', en: 'Water bottle 1L' },
    description: {
      ar: 'زجاجة مياه ستانلس ١ لتر، تحفظ البرودة ٢٤ ساعة.',
      en: 'A one-litre steel water bottle that keeps cold for 24 hours.',
    },
    price: 9500,
    compareAtPrice: null,
    stock: 50,
    image: '/img/f-bottle.jpg',
    alt: 'زجاجة مياه',
  },
  {
    category: 'decor',
    slug: 'table-lamp',
    sku: 'LP-DESK',
    name: { ar: 'لمبة طاولة', en: 'Table lamp' },
    description: {
      ar: 'لمبة طاولة بتصميم بسيط وإضاءة دافئة، وذراع قابل للتوجيه.',
      en: 'A table lamp with a simple shape, warm light and an adjustable arm.',
    },
    price: 115000,
    compareAtPrice: 140000,
    stock: 14,
    image: 'https://cdn.stocksnap.io/img-thumbs/960w/6QHJ61570D.jpg',
    alt: 'لمبة طاولة',
  },
];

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
];

/**
 * A shelf names a rule, not a list of products, so it follows the catalogue:
 * the server resolves it when the storefront asks. The discounts come from the
 * variants' own compareAtPrice.
 */
const DEAL_BLOCKS = [
  {
    key: 'electronics-shelf',
    order: 1,
    title: { ar: 'إلكترونيات مختارة', en: 'Picked electronics' },
    query: { categorySlug: 'electronics', minDiscountPercent: 0, sort: 'newest', limit: 6 },
    promoKey: 'sound',
  },
  {
    key: 'home-shelf',
    order: 2,
    title: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' },
    query: { categorySlug: 'home-kitchen', minDiscountPercent: 10, sort: 'price_desc', limit: 4 },
    promoKey: 'coffee',
  },
  {
    key: 'best-discounts',
    order: 3,
    title: { ar: 'أكبر خصومات الأسبوع', en: 'The biggest cuts this week' },
    query: { minDiscountPercent: 15, sort: 'newest', limit: 8 },
    promoKey: 'cod',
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
        password: shop.password,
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
        ],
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
        name: root.name,
        slug: root.slug,
        depth: 0,
        isActive: true,
      });

      categories.set(root.slug, created);
      rootOf.set(root.slug, root.slug);

      for (const child of root.children) {
        const node = await Category.create({
          name: child.name,
          slug: child.slug,
          parent: created._id,
          ancestors: [created._id],
          depth: 1,
          isActive: true,
        });

        categories.set(child.slug, node);
        rootOf.set(child.slug, root.slug);
      }
    }

    for (const item of PRODUCTS) {
      const shop = shops.get(shopForRoot.get(rootOf.get(item.category)));

      if (!shop) throw new Error(`No demo shop sells "${item.category}"`);

      const product = await Product.create({
        store: shop.store._id,
        category: categories.get(item.category)._id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        images: [{ publicId: `seed/${item.slug}`, url: item.image, alt: item.alt }],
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
        store: shop.store._id,
        product: product._id,
        variantId: product.variants[0]._id,
        sku: item.sku,
        delta: item.stock,
        stockAfter: item.stock,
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
        isActive: true,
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
        isActive: true,
        title: block.title,
        source: DEAL_SOURCE.QUERY,
        query: block.query,
        promo: promosByKey.get(block.promoKey)?._id ?? null,
      });
    }

    console.log('Seeded:');
    console.log(`  admin     ${ADMIN.email} / ${ADMIN.password}`);
    console.log(`  customer  ${CUSTOMER.email} / ${CUSTOMER.password}`);

    for (const shop of STORES) {
      console.log(`  seller    ${shop.email} / ${shop.password}  (store: ${shop.key})`);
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
