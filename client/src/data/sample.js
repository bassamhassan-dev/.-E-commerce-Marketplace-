/**
 * SAMPLE DATA — the prototype's catalogue.
 *
 * It has two jobs: it fills the sections that have no API behind them yet (hero
 * slides, category cards, flash deals, trust strip, footer) and it is the
 * fallback the product grid renders when the API is unreachable, so the page
 * never looks broken in a demo.
 */

export const CATEGORY_LABELS = {
  electronics: 'إلكترونيات',
  fashion: 'أزياء',
  home: 'المنزل والمطبخ',
  gaming: 'ألعاب الفيديو',
};

export const SAMPLE_PRODUCTS = [
  // ---- flash deals ----
  {
    id: 'f1',
    title: 'حقيبة كتف جلدية سوداء بحلية معدنية',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-bag-black.jpg',
    price: 1299,
    old: 1899,
    rating: 4.7,
    reviews: 412,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },
  {
    id: 'f2',
    title: 'حذاء رياضي جلد بني بنعل مرن',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-sneaker-brown.jpg',
    price: 899,
    old: 1249,
    rating: 4.5,
    reviews: 268,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },
  {
    id: 'f3',
    title: 'ساعة يد سوداء مقاومة للماء ٥ ATM',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-watch-black.jpg',
    price: 1750,
    old: 2400,
    rating: 4.8,
    reviews: 517,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },
  {
    id: 'f4',
    title: 'ترمس قهوة زجاجي ٦٠٠ مل بفلتر ستانلس',
    cat: 'home',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-carafe.jpg',
    price: 349,
    old: 499,
    rating: 4.6,
    reviews: 189,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },
  {
    id: 'f5',
    title: 'حبوب قهوة مختصة محمّصة ١ كجم',
    cat: 'home',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-beans.jpg',
    price: 425,
    old: 560,
    rating: 4.9,
    reviews: 934,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },
  {
    id: 'f6',
    title: 'زمزمية حرارية ٧٥٠ مل تحفظ الحرارة ١٢ ساعة',
    cat: 'home',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-bottle.jpg',
    price: 219,
    old: 320,
    rating: 4.4,
    reviews: 146,
    flash: true,
    tag: 'عرض خاطف • كمية محدودة',
  },

  // ---- main grid ----
  {
    id: 'g1',
    title: 'سماعات رأس لاسلكية بعزل الضجيج النشط',
    cat: 'electronics',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg',
    price: 2450,
    old: 3100,
    rating: 4.8,
    reviews: 1204,
    badge: 'عرض اليوم',
    badgeKind: 'ink',
  },
  {
    id: 'g2',
    title: 'ساعة يد كلاسيكية بحزام جلد طبيعي',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-watch-leather.jpg',
    price: 1890,
    old: 2350,
    rating: 4.7,
    reviews: 846,
    badge: 'جديد',
    badgeKind: 'link',
  },
  {
    id: 'g3',
    title: 'حذاء رياضي أبيض كاجوال للجنسين',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-sneaker-white.jpg',
    price: 1150,
    old: 1499,
    rating: 4.6,
    reviews: 2318,
    badge: 'خصم ٢٣٪',
    badgeKind: 'crimson',
  },
  {
    id: 'g4',
    title: 'لابتوب احترافي ١٤ بوصة، ١٦ جيجا رام',
    cat: 'electronics',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-laptop.jpg',
    price: 32900,
    old: 38500,
    rating: 4.9,
    reviews: 512,
    badge: 'النخبة',
    badgeKind: 'gold',
  },
  {
    id: 'g5',
    title: 'حقيبة يد جلد صناعي بلون مرجاني',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-bag-coral.jpg',
    price: 1499,
    old: 1950,
    rating: 4.5,
    reviews: 327,
  },
  {
    id: 'g6',
    title: 'يد تحكم لاسلكية متوافقة مع كل الأجهزة',
    cat: 'gaming',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-controller.jpg',
    price: 1299,
    old: 1650,
    rating: 4.8,
    reviews: 1876,
    badge: 'الأكثر مبيعاً',
    badgeKind: 'ink',
  },
  {
    id: 'g7',
    title: 'ماكينة قهوة إسبريسو ١٥ بار مع مبخّر حليب',
    cat: 'home',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-coffee.jpg',
    price: 5450,
    old: 6800,
    rating: 4.7,
    reviews: 734,
    badge: 'عرض اليوم',
    badgeKind: 'ink',
  },
  {
    id: 'g8',
    title: 'سنيكرز عصري بألوان الباستيل',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-sneaker-pastel.jpg',
    price: 1080,
    old: 1399,
    rating: 4.4,
    reviews: 198,
  },
  {
    id: 'g9',
    title: 'ساعة أوتوماتيك بحزام جلد وعلبة فاخرة',
    cat: 'fashion',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-watch-auto.jpg',
    price: 4300,
    old: 5200,
    rating: 4.9,
    reviews: 256,
    badge: 'النخبة',
    badgeKind: 'gold',
  },
  {
    id: 'g10',
    title: 'سماعات أذن لاسلكية بعلبة شحن سريعة',
    cat: 'electronics',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-earbuds.jpg',
    price: 1650,
    old: 2199,
    rating: 4.6,
    reviews: 3102,
    badge: 'خصم ٢٥٪',
    badgeKind: 'crimson',
  },
  {
    id: 'g11',
    title: 'كيبورد ميكانيكي عربي بإضاءة خلفية',
    cat: 'electronics',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-keyboard.jpg',
    price: 1899,
    old: 2400,
    rating: 4.7,
    reviews: 921,
  },
  {
    id: 'g12',
    title: 'جهاز ألعاب منزلي بإصدار محدود',
    cat: 'gaming',
    img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-console.jpg',
    price: 24500,
    old: 27000,
    rating: 4.9,
    reviews: 643,
    badge: 'جديد',
    badgeKind: 'link',
  },
];

export const SAMPLE_GRID = SAMPLE_PRODUCTS.filter((product) => !product.flash);

export const HERO_SLIDES = [
  {
    id: 'fashion',
    bg: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-fashion.jpg',
    badge: { icon: 'sparkles', text: { ar: 'تشكيلة الموسم الجديد', en: 'New season edit' } },
    title: {
      first: { ar: 'أناقة عصرية', en: 'Everyday elegance' },
      secondPre: { ar: 'تناسب ', en: 'for ' },
      secondEm: { ar: 'كل أسلوب حياة', en: 'every way you live' },
    },
    sub: {
      ar: 'اكتشف تشكيلة جديدة من الساعات والحقائب والأحذية الرياضية بأسعار حصرية، مع توصيل سريع حتى باب منزلك.',
      en: 'A new drop of watches, bags and trainers at exclusive prices, delivered fast to your door.',
    },
    cta: { label: { ar: 'اكتشف الموضة', en: 'Shop fashion' }, href: '#grid' },
    ghost: { label: { ar: 'شاهد العروض', en: 'See the deals' }, href: '#flash' },
    card: {
      tag: { ar: 'الأكثر رواجاً هذا الأسبوع', en: 'Trending this week' },
      img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/cat-f1.jpg',
      alt: { ar: 'حذاء رياضي أبيض', en: 'White trainer' },
      foot: { ar: 'خصم حتى ٤٥٪', en: 'Up to 45% off' },
    },
  },
  {
    id: 'tech',
    bg: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-tech.jpg',
    badge: { icon: 'zap', text: { ar: 'تقنية بأسعار مخفّضة', en: 'Tech at lower prices' } },
    title: {
      first: { ar: 'تقنية تسمعها', en: 'Tech you can hear' },
      secondPre: { ar: '', en: '' },
      secondEm: { ar: 'وتشعر بها', en: 'and feel' },
    },
    sub: {
      ar: 'سماعات وأجهزة ذكية مختارة بعناية، بخصومات تصل إلى ٤٠٪ وضمان سنة كاملة على كل قطعة.',
      en: 'Headphones and smart devices picked with care, up to 40% off and a full year of warranty on every piece.',
    },
    cta: { label: { ar: 'تسوّق الإلكترونيات', en: 'Shop electronics' }, href: '#grid' },
    ghost: { label: { ar: 'العروض الخاطفة', en: 'Flash deals' }, href: '#flash' },
    card: {
      tag: { ar: 'صوت نقي بلا ضجيج', en: 'Clean sound, no noise' },
      img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/cat-e3.jpg',
      alt: { ar: 'سماعات أذن لاسلكية', en: 'Wireless earbuds' },
      foot: { ar: 'خصم حتى ٣٥٪', en: 'Up to 35% off' },
    },
  },
  {
    id: 'home',
    bg: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-home.jpg',
    badge: { icon: 'sparkles', text: { ar: 'بيتك أذكى وأجمل', en: 'A smarter, nicer home' } },
    title: {
      first: { ar: 'كل ما يحتاجه بيتك', en: 'Everything your home needs' },
      secondPre: { ar: 'في ', en: 'in ' },
      secondEm: { ar: 'مكان واحد', en: 'one place' },
    },
    sub: {
      ar: 'أدوات مطبخ وأجهزة منزلية بأسعار تبدأ من ٢٤٩ ج.م.',
      en: 'Kitchen tools and home appliances from 249 EGP.',
    },
    cta: { label: { ar: 'جهّز مطبخك', en: 'Set up your kitchen' }, href: '#grid' },
    ghost: { label: { ar: 'تصفّح الأقسام', en: 'Browse categories' }, href: '#cats' },
    card: {
      tag: { ar: 'لمطبخ أهدأ صباحاً', en: 'For a calmer morning' },
      img: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-carafe.jpg',
      alt: { ar: 'ترمس قهوة زجاجي', en: 'Glass coffee carafe' },
      foot: { ar: 'يبدأ من ٢٤٩ ج.م', en: 'From 249 EGP' },
    },
  },
];

export const CITIES = [
  { ar: 'القاهرة، مصر', en: 'Cairo, Egypt' },
  { ar: 'الجيزة، مصر', en: 'Giza, Egypt' },
  { ar: 'الإسكندرية، مصر', en: 'Alexandria, Egypt' },
  { ar: 'المنصورة، مصر', en: 'Mansoura, Egypt' },
  { ar: 'أسيوط، مصر', en: 'Asyut, Egypt' },
  { ar: 'الرياض، السعودية', en: 'Riyadh, Saudi Arabia' },
];

export const NAV_LINKS = [
  { label: { ar: 'إلكترونيات', en: 'Electronics' }, href: '#grid', cat: 'electronics' },
  { label: { ar: 'الأزياء والموضة', en: 'Fashion' }, href: '#grid', cat: 'fashion' },
  { label: { ar: 'المنزل والمطبخ', en: 'Home and kitchen' }, href: '#grid', cat: 'home' },
  { label: { ar: 'ألعاب الفيديو', en: 'Video games' }, href: '#grid', cat: 'gaming' },
];

/**
 * The four lines under the grid.
 *
 * Every one of them has to be true of the product as it is built, because a
 * promise on the homepage is a promise the support inbox has to keep:
 *  - the return window is RETURN_WINDOW_DAYS in the return module (14), counted
 *    from delivery, and the shop decides on the request;
 *  - shipping is per shop: each one sets its own couriers and its own timing,
 *    so there is no platform-wide "48 hours";
 *  - cash on delivery is how the checkout collects, so it is a fact;
 *  - a shop is approved by the marketplace before it can sell.
 * The old rows promised thirty days, forty-eight hours and an all-day support
 * team. None of the three existed.
 */
export const TRUST_ITEMS = [
  {
    icon: 'undo',
    title: { ar: 'إرجاع خلال ١٤ يوم', en: 'Returns within 14 days' },
    text: {
      ar: 'من يوم التوصيل، والمحل بيراجع الطلب',
      en: 'From the delivery day, and the shop reviews the order',
    },
  },
  {
    icon: 'truck',
    title: { ar: 'التوصيل من المحل', en: 'Delivery by the shop' },
    text: {
      ar: 'كل محل بيحدد شركة الشحن ومدته',
      en: 'Each shop sets its own carrier and timing',
    },
  },
  {
    icon: 'check',
    title: { ar: 'الدفع عند الاستلام', en: 'Cash on delivery' },
    text: { ar: 'بتدفع لما الطلب يوصلك', en: 'You pay when the order reaches you' },
  },
  {
    icon: 'heart',
    title: { ar: 'محلات مراجَعة', en: 'Reviewed shops' },
    text: {
      ar: 'كل محل بيوافق عليه دكان قبل ما يبيع',
      en: 'Dokkan approves every shop before it sells',
    },
  },
];

export const FOOTER_COLUMNS = [
  {
    title: { ar: 'اعرف المزيد عنا', en: 'More about us' },
    links: [
      { label: { ar: 'من نحن', en: 'About us' } },
      { label: { ar: 'الوظائف', en: 'Careers' } },
      { label: { ar: 'مدونة {brand}', en: '{brand} blog' } },
      { label: { ar: 'برنامج الشركاء', en: 'Partner programme' } },
    ],
  },
  {
    title: { ar: 'تسوق بثقة', en: 'Shop with confidence' },
    links: [
      { label: { ar: 'سياسة الإرجاع', en: 'Returns policy' } },
      { label: { ar: 'الشحن والتوصيل', en: 'Shipping and delivery' } },
      { label: { ar: 'الدفع الآمن', en: 'Secure payment' } },
      { label: { ar: 'الضمان والصيانة', en: 'Warranty and service' } },
    ],
  },
  {
    title: { ar: 'كن شريكنا معنا', en: 'Partner with us' },
    links: [
      { label: { ar: 'بِع على {brand}', en: 'Sell on {brand}' } },
      { label: { ar: '{brand} للأعمال', en: '{brand} for business' } },
      { label: { ar: 'برنامج العمولة', en: 'Affiliate programme' } },
      { label: { ar: 'الإعلان معنا', en: 'Advertise with us' } },
    ],
  },
  {
    title: { ar: 'نظام التصميم (UI/UX)', en: 'Design system (UI/UX)' },
    links: [
      { label: { ar: 'مكتبة المكوّنات', en: 'Component library' } },
      { label: { ar: 'الألوان والخطوط', en: 'Colours and type' } },
      { label: { ar: 'إرشادات الحركة', en: 'Motion guidelines' } },
    ],
  },
];

/* The shop takes cash on delivery only, so the footer says only that. A card
   mark under the columns would promise a way to pay that does not exist. */
export const PAY_METHODS = [{ ar: 'الدفع عند الاستلام', en: 'Cash on delivery' }];
