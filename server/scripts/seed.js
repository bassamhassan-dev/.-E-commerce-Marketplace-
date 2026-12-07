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
 * admin, one customer, four approved sellers with stores that ship everywhere,
 * ten top-level categories with children under each, and 38 published products
 * spread so that no root category is empty.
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
 * Cloudinary configured. A handful of photos are reused across the demo
 * catalogue: they are placeholders, not product shots.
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
    key: 'cairo-books',
    name: 'Cairo Books',
    email: 'seller@example.com',
    password: 'Seller12345',
    phone: '01012345678',
    description: 'كتب عربية وإنجليزية، وتوصيل لكل محافظات مصر',
    roots: ['books-stationery', 'kids'],
  },
  {
    key: 'al-noor-electronics',
    name: 'النور إلكترونيكس',
    email: 'seller2@example.com',
    password: 'Seller12345',
    phone: '01023456789',
    description: 'موبايلات ولابتوبات وأجهزة ألعاب بضمان محلي',
    roots: ['electronics', 'gaming'],
  },
  {
    key: 'dokkan-home',
    name: 'بيت دكان',
    email: 'seller3@example.com',
    password: 'Seller12345',
    phone: '01034567890',
    description: 'كل حاجة للبيت والمطبخ والعناية اليومية',
    roots: ['home-kitchen', 'beauty', 'supermarket'],
  },
  {
    key: 'dokkan-market',
    name: 'دكان ماركت',
    email: 'seller4@example.com',
    password: 'Seller12345',
    phone: '01045678901',
    description: 'أزياء ورياضة ومستلزمات سيارات',
    roots: ['fashion', 'sports', 'cars'],
  },
];

const PHOTO = (id) => `https://cdn.stocksnap.io/img-thumbs/960w/${id}.jpg`;

const CATEGORIES = [
  {
    slug: 'electronics',
    name: { ar: 'إلكترونيات', en: 'Electronics' },
    children: [
      { slug: 'mobiles-tablets', name: { ar: 'موبايلات وتابلت', en: 'Phones & tablets' } },
      { slug: 'laptops', name: { ar: 'لابتوبات', en: 'Laptops' } },
      { slug: 'headphones', name: { ar: 'سماعات', en: 'Headphones' } },
      { slug: 'tv-screens', name: { ar: 'شاشات وتليفزيونات', en: 'TVs & screens' } },
      { slug: 'smartwatches', name: { ar: 'ساعات ذكية', en: 'Smartwatches' } },
      { slug: 'cameras', name: { ar: 'كاميرات', en: 'Cameras' } },
      { slug: 'cables-chargers', name: { ar: 'كابلات وشواحن', en: 'Cables & chargers' } },
    ],
  },
  {
    slug: 'fashion',
    name: { ar: 'أزياء وموضة', en: 'Fashion & Style' },
    children: [
      { slug: 'women', name: { ar: 'حريمي', en: 'Women' } },
      { slug: 'men', name: { ar: 'رجالي', en: 'Men' } },
      { slug: 'kids-fashion', name: { ar: 'أطفال', en: 'Kids' } },
      { slug: 'shoes', name: { ar: 'أحذية', en: 'Shoes' } },
      { slug: 'bags', name: { ar: 'شنط', en: 'Bags' } },
    ],
  },
  {
    slug: 'home-kitchen',
    name: { ar: 'المنزل والمطبخ', en: 'Home & Kitchen' },
    children: [
      { slug: 'appliances', name: { ar: 'أجهزة منزلية', en: 'Appliances' } },
      { slug: 'kitchen-tools', name: { ar: 'أدوات مطبخ', en: 'Kitchen tools' } },
      { slug: 'decor', name: { ar: 'ديكور', en: 'Decor' } },
      { slug: 'bedding', name: { ar: 'مفروشات', en: 'Bedding' } },
      { slug: 'storage', name: { ar: 'تخزين وتنظيم', en: 'Storage' } },
    ],
  },
  {
    slug: 'beauty',
    name: { ar: 'الجمال والعناية', en: 'Beauty & Care' },
    children: [
      { slug: 'perfumes', name: { ar: 'عطور', en: 'Perfumes' } },
      { slug: 'makeup', name: { ar: 'مكياج', en: 'Makeup' } },
      { slug: 'skincare', name: { ar: 'عناية بالبشرة', en: 'Skincare' } },
      { slug: 'haircare', name: { ar: 'عناية بالشعر', en: 'Haircare' } },
    ],
  },
  {
    slug: 'sports',
    name: { ar: 'رياضة ولياقة', en: 'Sports & Fitness' },
    children: [
      { slug: 'sportswear', name: { ar: 'ملابس رياضية', en: 'Sportswear' } },
      { slug: 'equipment', name: { ar: 'أجهزة تمرين', en: 'Equipment' } },
      { slug: 'cardio', name: { ar: 'كارديو', en: 'Cardio' } },
      { slug: 'supplements', name: { ar: 'مكملات', en: 'Supplements' } },
    ],
  },
  {
    slug: 'gaming',
    name: { ar: 'ألعاب فيديو', en: 'Video Games' },
    children: [
      { slug: 'playstation', name: { ar: 'بلايستيشن', en: 'PlayStation' } },
      { slug: 'xbox', name: { ar: 'إكس بوكس', en: 'Xbox' } },
      { slug: 'nintendo', name: { ar: 'نينتندو', en: 'Nintendo' } },
      { slug: 'gaming-accessories', name: { ar: 'إكسسوارات', en: 'Accessories' } },
    ],
  },
  {
    slug: 'supermarket',
    name: { ar: 'سوبر ماركت', en: 'Supermarket' },
    children: [
      { slug: 'groceries', name: { ar: 'بقالة', en: 'Groceries' } },
      { slug: 'drinks', name: { ar: 'مشروبات', en: 'Drinks' } },
      { slug: 'cleaning', name: { ar: 'منظفات', en: 'Cleaning' } },
      { slug: 'personal-care', name: { ar: 'عناية شخصية', en: 'Personal care' } },
    ],
  },
  {
    slug: 'books-stationery',
    name: { ar: 'كتب وأدوات مكتبية', en: 'Books & Stationery' },
    children: [
      { slug: 'books', name: { ar: 'كتب', en: 'Books' } },
      { slug: 'school-supplies', name: { ar: 'أدوات مدرسية', en: 'School supplies' } },
      { slug: 'office', name: { ar: 'مكتبية', en: 'Office' } },
    ],
  },
  {
    slug: 'kids',
    name: { ar: 'مستلزمات أطفال', en: 'Baby & Kids' },
    children: [
      { slug: 'kids-clothing', name: { ar: 'ملابس أطفال', en: 'Kids clothing' } },
      { slug: 'toys', name: { ar: 'لعب أطفال', en: 'Toys' } },
      { slug: 'strollers', name: { ar: 'عربية أطفال', en: 'Strollers' } },
    ],
  },
  {
    slug: 'cars',
    name: { ar: 'سيارات وإكسسوارات', en: 'Cars & Accessories' },
    children: [
      { slug: 'car-accessories', name: { ar: 'إكسسوارات سيارات', en: 'Car accessories' } },
      { slug: 'oils-fluids', name: { ar: 'زيوت وسوائل', en: 'Oils & fluids' } },
      { slug: 'tires', name: { ar: 'إطارات', en: 'Tires' } },
    ],
  },
];

const PRODUCTS = [
  {
    category: 'headphones',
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
    category: 'smartwatches',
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
    category: 'cables-chargers',
    slug: 'usb-c-cable-2m',
    sku: 'CB-USBC-2M',
    name: { ar: 'كيبل USB-C ٢ متر', en: 'USB-C cable, 2m' },
    description: {
      ar: 'كيبل USB-C بطول ٢ متر، يدعم الشحن السريع ونقل البيانات.',
      en: 'A 2m USB-C cable for fast charging and data transfer.',
    },
    price: 12_500,
    compareAtPrice: 16_000,
    stock: 60,
    photo: 'TCSL0ZGITJ',
    alt: 'كيبل USB-C',
  },
  {
    category: 'cables-chargers',
    slug: 'fast-charger-25w',
    sku: 'CH-25W',
    name: { ar: 'شاحن سريع ٢٥ واط', en: 'Fast charger 25W' },
    description: {
      ar: 'شاحن سريع ٢٥ واط بمنفذ USB-C، يعمل مع الموبايلات الحديثة.',
      en: 'A 25W fast charger with a USB-C port, for modern phones.',
    },
    price: 29_000,
    stock: 45,
    photo: 'DJFEUF4EV6',
    alt: 'شاحن سريع',
  },
  {
    category: 'headphones',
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
    category: 'men',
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
    category: 'shoes',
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
    category: 'women',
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
    category: 'appliances',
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
    category: 'kitchen-tools',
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
    category: 'decor',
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
    category: 'gaming-accessories',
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
    category: 'gaming-accessories',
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
    category: 'gaming-accessories',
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
  {
    category: 'perfumes',
    slug: 'oud-perfume',
    sku: 'PR-OUD-50',
    name: { ar: 'عطر عود ٥٠ مل', en: 'Oud perfume 50ml' },
    description: {
      ar: 'عطر شرقي بثبات طويل، مناسب للمناسبات والاستخدام اليومي.',
      en: 'A warm oriental scent that lasts, for evenings and every day.',
    },
    price: 85000,
    compareAtPrice: 110000,
    stock: 18,
    photo: 'DK118BUX57',
    alt: 'عطر عود',
  },
  {
    category: 'makeup',
    slug: 'matte-lipstick',
    sku: 'MK-LIP-M',
    name: { ar: 'أحمر شفاه مطفي', en: 'Matte lipstick' },
    description: {
      ar: 'أحمر شفاه بلمسة مطفية وثبات طويل، بدرجات تناسب البشرة المصرية.',
      en: 'A long-wear matte lipstick in shades picked for warm skin.',
    },
    price: 22000,
    stock: 40,
    photo: 'EVAARS1W4M',
    alt: 'أحمر شفاه',
  },
  {
    category: 'skincare',
    slug: 'vitamin-c-serum',
    sku: 'SK-VITC-30',
    name: { ar: 'سيروم فيتامين سي ٣٠ مل', en: 'Vitamin C serum 30ml' },
    description: {
      ar: 'سيروم فيتامين سي لتوحيد لون البشرة، يُستخدم صباحًا قبل المرطب.',
      en: 'A vitamin C serum for uneven tone, used in the morning before moisturiser.',
    },
    price: 45000,
    compareAtPrice: 55000,
    stock: 25,
    photo: '53ZL5GR6DC',
    alt: 'سيروم فيتامين سي',
  },
  {
    category: 'haircare',
    slug: 'argan-hair-oil',
    sku: 'HR-ARGAN-100',
    name: { ar: 'زيت أرغان للشعر ١٠٠ مل', en: 'Argan hair oil 100ml' },
    description: {
      ar: 'زيت أرغان للشعر الجاف، بدون سيليكون.',
      en: 'Silicone-free argan oil for dry hair.',
    },
    price: 18000,
    stock: 30,
    photo: '6EMBFCXU0J',
    alt: 'زيت أرغان',
  },
  {
    category: 'sportswear',
    slug: 'running-shoes',
    sku: 'SP-SHOE-42',
    name: { ar: 'حذاء جري', en: 'Running shoes' },
    description: {
      ar: 'حذاء جري خفيف بنعل مرن، مقاسات من ٤٠ لـ ٤٥.',
      en: 'A light running shoe with a flexible sole, sizes 40 to 45.',
    },
    price: 145000,
    compareAtPrice: 180000,
    stock: 20,
    photo: '53ZL5GR6DC',
    alt: 'حذاء جري',
  },
  {
    category: 'equipment',
    slug: 'dumbbell-set',
    sku: 'SP-DUMB-20',
    name: { ar: 'طقم دمبل ٢٠ كجم', en: 'Dumbbell set 20kg' },
    description: {
      ar: 'طقم دمبل قابل للتعديل بإجمالي ٢٠ كجم، مناسب للتمرين في البيت.',
      en: 'An adjustable dumbbell set, 20kg total, for training at home.',
    },
    price: 95000,
    stock: 12,
    photo: 'F7RKY3X1DF',
    alt: 'طقم دمبل',
  },
  {
    category: 'equipment',
    slug: 'yoga-mat',
    sku: 'SP-YOGA-6',
    name: { ar: 'مات يوغا ٦ مم', en: 'Yoga mat 6mm' },
    description: {
      ar: 'مات يوغا بقبضة مانعة للانزلاق، مع حزام للحمل.',
      en: 'A non-slip yoga mat with a carry strap.',
    },
    price: 32000,
    stock: 35,
    photo: 'T2DS9PUWRZ',
    alt: 'مات يوغا',
  },
  {
    category: 'supplements',
    slug: 'whey-1kg',
    sku: 'SP-WHEY-1',
    name: { ar: 'بروتين واي ١ كجم', en: 'Whey protein 1kg' },
    description: {
      ar: 'بروتين واي بنكهة الشوكولاتة، يُخلط بالماء أو اللبن.',
      en: 'Chocolate whey protein, mixed with water or milk.',
    },
    price: 210000,
    stock: 15,
    photo: 'NOLZXJLYKF',
    alt: 'بروتين واي',
  },
  {
    category: 'cardio',
    slug: 'jump-rope',
    sku: 'SP-ROPE',
    name: { ar: 'حبل نط', en: 'Jump rope' },
    description: {
      ar: 'حبل نط بمقابض مريحة وطول قابل للتعديل.',
      en: 'A jump rope with comfortable grips and adjustable length.',
    },
    price: 9000,
    stock: 50,
    photo: 'B3FJDNOAMI',
    alt: 'حبل نط',
  },
  {
    category: 'groceries',
    slug: 'egyptian-rice-5kg',
    sku: 'SM-RICE-5',
    name: { ar: 'أرز مصري ٥ كجم', en: 'Egyptian rice 5kg' },
    description: {
      ar: 'أرز مصري حبة قصيرة، ٥ كجم.',
      en: 'Short-grain Egyptian rice, 5kg.',
    },
    price: 21000,
    stock: 60,
    photo: '6QHJ61570D',
    alt: 'أرز مصري',
  },
  {
    category: 'groceries',
    slug: 'olive-oil-1l',
    sku: 'SM-OIL-1',
    name: { ar: 'زيت زيتون بكر ١ لتر', en: 'Extra virgin olive oil 1L' },
    description: {
      ar: 'زيت زيتون بكر ممتاز، عصر أول، ١ لتر.',
      en: 'First-press extra virgin olive oil, 1 litre.',
    },
    price: 38000,
    compareAtPrice: 45000,
    stock: 28,
    photo: 'T2DS9PUWRZ',
    alt: 'زيت زيتون',
  },
  {
    category: 'drinks',
    slug: 'sparkling-water-pack',
    sku: 'SM-WATER-6',
    name: { ar: 'مياه غازية ٦ زجاجات', en: 'Sparkling water, 6 bottles' },
    description: {
      ar: 'مياه غازية بدون سكر، ٦ زجاجات ٦٠٠ مل.',
      en: 'Unsweetened sparkling water, six 600ml bottles.',
    },
    price: 12000,
    stock: 45,
    photo: 'DJFEUF4EV6',
    alt: 'مياه غازية',
  },
  {
    category: 'cleaning',
    slug: 'dish-soap-1l',
    sku: 'SM-DISH-1',
    name: { ar: 'سائل غسيل أطباق ١ لتر', en: 'Dish soap 1L' },
    description: {
      ar: 'سائل غسيل أطباق برائحة الليمون، ١ لتر.',
      en: 'Lemon dish soap, 1 litre.',
    },
    price: 8500,
    stock: 70,
    photo: 'TCSL0ZGITJ',
    alt: 'سائل غسيل أطباق',
  },
  {
    category: 'personal-care',
    slug: 'shampoo-400ml',
    sku: 'SM-SHAM-400',
    name: { ar: 'شامبو ٤٠٠ مل', en: 'Shampoo 400ml' },
    description: {
      ar: 'شامبو للشعر العادي، ٤٠٠ مل.',
      en: 'Shampoo for normal hair, 400ml.',
    },
    price: 16000,
    stock: 55,
    photo: 'PFHFKXTMYD',
    alt: 'شامبو',
  },
  {
    category: 'books',
    slug: 'arabic-novel',
    sku: 'BK-NOVEL-1',
    name: { ar: 'رواية عربية', en: 'Arabic novel' },
    description: {
      ar: 'رواية عربية معاصرة، غلاف عادي.',
      en: 'A contemporary Arabic novel, paperback.',
    },
    price: 12000,
    stock: 40,
    photo: 'DK118BUX57',
    alt: 'رواية عربية',
  },
  {
    category: 'school-supplies',
    slug: 'notebook-a5',
    sku: 'BK-NOTE-A5',
    name: { ar: 'كشكول A5', en: 'A5 notebook' },
    description: {
      ar: 'كشكول A5، ٢٠٠ ورقة مسطرة.',
      en: 'An A5 ruled notebook, 200 pages.',
    },
    price: 4500,
    stock: 80,
    photo: 'EVAARS1W4M',
    alt: 'كشكول',
  },
  {
    category: 'school-supplies',
    slug: 'pen-set',
    sku: 'BK-PEN-4',
    name: { ar: 'طقم أقلام جاف', en: 'Pen set' },
    description: {
      ar: 'طقم ٤ أقلام جاف بألوان مختلفة.',
      en: 'Four ballpoint pens in different colours.',
    },
    price: 6500,
    stock: 90,
    photo: '53ZL5GR6DC',
    alt: 'طقم أقلام',
  },
  {
    category: 'office',
    slug: 'desk-organizer',
    sku: 'BK-ORG',
    name: { ar: 'منظم مكتب', en: 'Desk organizer' },
    description: {
      ar: 'منظم مكتب خشبي بأربع خانات.',
      en: 'A four-slot wooden desk organizer.',
    },
    price: 19000,
    stock: 25,
    photo: '6QHJ61570D',
    alt: 'منظم مكتب',
  },
  {
    category: 'kids-clothing',
    slug: 'baby-onesie',
    sku: 'KD-ONESIE-0',
    name: { ar: 'أفرول بيبي', en: 'Baby onesie' },
    description: {
      ar: 'أفرول قطني ناعم للأطفال من ٠ لـ ٦ شهور.',
      en: 'A soft cotton onesie for 0 to 6 months.',
    },
    price: 15000,
    stock: 35,
    photo: 'NOLZXJLYKF',
    alt: 'أفرول بيبي',
  },
  {
    category: 'toys',
    slug: 'building-blocks',
    sku: 'KD-BLOCKS',
    name: { ar: 'مكعبات بناء ١٠٠ قطعة', en: 'Building blocks' },
    description: {
      ar: 'مكعبات بناء ١٠٠ قطعة للأطفال من ٣ سنين.',
      en: 'A 100-piece building block set for ages 3 and up.',
    },
    price: 42000,
    compareAtPrice: 52000,
    stock: 22,
    photo: 'B3FJDNOAMI',
    alt: 'مكعبات بناء',
  },
  {
    category: 'strollers',
    slug: 'compact-stroller',
    sku: 'KD-STROLL',
    name: { ar: 'عربية أطفال', en: 'Compact stroller' },
    description: {
      ar: 'عربية أطفال خفيفة تُطوى بيد واحدة، مع حمالة.',
      en: 'A light stroller that folds with one hand, with a cover.',
    },
    price: 320000,
    compareAtPrice: 380000,
    stock: 8,
    photo: 'DJFEUF4EV6',
    alt: 'عربية أطفال',
  },
  {
    category: 'kids-clothing',
    slug: 'kids-backpack',
    sku: 'KD-BAG',
    name: { ar: 'شنطة مدرسية للأطفال', en: 'Kids backpack' },
    description: {
      ar: 'شنطة مدرسية خفيفة بجيب للزجاجة، مناسبة للمرحلة الابتدائية.',
      en: 'A light school backpack with a bottle pocket.',
    },
    price: 28000,
    stock: 30,
    photo: 'PFHFKXTMYD',
    alt: 'شنطة مدرسية',
  },
  {
    category: 'car-accessories',
    slug: 'car-phone-holder',
    sku: 'CR-HOLDER',
    name: { ar: 'حامل موبايل للسيارة', en: 'Car phone holder' },
    description: {
      ar: 'حامل موبايل يثبت على فتحة التكييف، دوران ٣٦٠ درجة.',
      en: 'A vent-mounted phone holder with 360-degree rotation.',
    },
    price: 14000,
    stock: 40,
    photo: 'TCSL0ZGITJ',
    alt: 'حامل موبايل',
  },
  {
    category: 'oils-fluids',
    slug: 'engine-oil-5w30',
    sku: 'CR-OIL-5W30',
    name: { ar: 'زيت محرك ٥W-30', en: 'Engine oil 5W-30' },
    description: {
      ar: 'زيت محرك تخليقي ٥W-30، ٤ لتر.',
      en: 'Fully synthetic 5W-30 engine oil, 4 litres.',
    },
    price: 95000,
    stock: 20,
    photo: 'T2DS9PUWRZ',
    alt: 'زيت محرك',
  },
  {
    category: 'tires',
    slug: 'tire-185-65',
    sku: 'CR-TIRE-185',
    name: { ar: 'إطار ١٨٥/٦٥ R15', en: 'Tire 185/65 R15' },
    description: {
      ar: 'إطار مقاس ١٨٥/٦٥ R15 بمعدل تحمل قياسي.',
      en: 'A 185/65 R15 tire with a standard load rating.',
    },
    price: 135000,
    stock: 16,
    photo: 'F7RKY3X1DF',
    alt: 'إطار',
  },
  {
    category: 'car-accessories',
    slug: 'car-vacuum',
    sku: 'CR-VAC',
    name: { ar: 'مكنسة سيارة', en: 'Car vacuum' },
    description: {
      ar: 'مكنسة سيارة تعمل ببطارية، مع رأس للشقوق.',
      en: 'A battery car vacuum with a crevice tool.',
    },
    price: 78000,
    compareAtPrice: 92000,
    stock: 18,
    photo: '6EMBFCXU0J',
    alt: 'مكنسة سيارة',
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
