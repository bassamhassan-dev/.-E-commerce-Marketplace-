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
    img: '/img/f-bag-black.jpg',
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
    img: '/img/f-sneaker-brown.jpg',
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
    img: '/img/f-watch-black.jpg',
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
    img: '/img/f-carafe.jpg',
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
    img: '/img/f-beans.jpg',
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
    img: '/img/f-bottle.jpg',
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
    img: '/img/p-headphones.jpg',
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
    img: '/img/p-watch-leather.jpg',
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
    img: '/img/p-sneaker-white.jpg',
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
    img: '/img/p-laptop.jpg',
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
    img: '/img/p-bag-coral.jpg',
    price: 1499,
    old: 1950,
    rating: 4.5,
    reviews: 327,
  },
  {
    id: 'g6',
    title: 'يد تحكم لاسلكية متوافقة مع كل الأجهزة',
    cat: 'gaming',
    img: '/img/p-controller.jpg',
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
    img: '/img/p-coffee.jpg',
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
    img: '/img/p-sneaker-pastel.jpg',
    price: 1080,
    old: 1399,
    rating: 4.4,
    reviews: 198,
  },
  {
    id: 'g9',
    title: 'ساعة أوتوماتيك بحزام جلد وعلبة فاخرة',
    cat: 'fashion',
    img: '/img/p-watch-auto.jpg',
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
    img: '/img/p-earbuds.jpg',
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
    img: '/img/p-keyboard.jpg',
    price: 1899,
    old: 2400,
    rating: 4.7,
    reviews: 921,
  },
  {
    id: 'g12',
    title: 'جهاز ألعاب منزلي بإصدار محدود',
    cat: 'gaming',
    img: '/img/p-console.jpg',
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
    bg: '/img/hero-fashion.jpg',
    badge: { icon: 'sparkles', text: 'تشكيلة الموسم الجديد' },
    title: { first: 'أناقة عصرية', secondPre: 'تناسب ', secondEm: 'كل أسلوب حياة' },
    sub: 'اكتشف تشكيلة جديدة من الساعات والحقائب والأحذية الرياضية بأسعار حصرية، مع توصيل سريع حتى باب منزلك.',
    cta: { label: 'اكتشف الموضة', href: '#grid' },
    ghost: { label: 'شاهد العروض', href: '#flash' },
    card: {
      tag: 'الأكثر رواجاً هذا الأسبوع',
      img: '/img/cat-f1.jpg',
      alt: 'حذاء رياضي أبيض',
      foot: 'خصم حتى ٤٥٪',
    },
  },
  {
    id: 'tech',
    bg: '/img/hero-tech.jpg',
    badge: { icon: 'zap', text: 'تقنية بأسعار مخفّضة' },
    title: { first: 'تقنية تسمعها', secondPre: '', secondEm: 'وتشعر بها' },
    sub: 'سماعات وأجهزة ذكية مختارة بعناية، بخصومات تصل إلى ٤٠٪ وضمان سنة كاملة على كل قطعة.',
    cta: { label: 'تسوّق الإلكترونيات', href: '#grid' },
    ghost: { label: 'العروض الخاطفة', href: '#flash' },
    card: {
      tag: 'صوت نقي بلا ضجيج',
      img: '/img/cat-e3.jpg',
      alt: 'سماعات أذن لاسلكية',
      foot: 'خصم حتى ٣٥٪',
    },
  },
  {
    id: 'home',
    bg: '/img/hero-home.jpg',
    badge: { icon: 'sparkles', text: 'بيتك أذكى وأجمل' },
    title: { first: 'كل ما يحتاجه بيتك', secondPre: 'في ', secondEm: 'مكان واحد' },
    sub: 'أدوات مطبخ وأجهزة منزلية بأسعار تبدأ من ٢٤٩ ج.م.',
    cta: { label: 'جهّز مطبخك', href: '#grid' },
    ghost: { label: 'تصفّح الأقسام', href: '#cats' },
    card: {
      tag: 'لمطبخ أهدأ صباحاً',
      img: '/img/f-carafe.jpg',
      alt: 'ترمس قهوة زجاجي',
      foot: 'يبدأ من ٢٤٩ ج.م',
    },
  },
];

export const CITIES = [
  'القاهرة، مصر',
  'الجيزة، مصر',
  'الإسكندرية، مصر',
  'المنصورة، مصر',
  'أسيوط، مصر',
  'الرياض، السعودية',
];

export const NAV_LINKS = [
  { label: 'إلكترونيات', href: '#grid', cat: 'electronics' },
  { label: 'الأزياء والموضة', href: '#grid', cat: 'fashion' },
  { label: 'المنزل والمطبخ', href: '#grid', cat: 'home' },
  { label: 'ألعاب الفيديو', href: '#grid', cat: 'gaming' },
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
  { icon: 'undo', title: 'إرجاع خلال ١٤ يوم', text: 'من يوم التوصيل، والمحل بيراجع الطلب' },
  { icon: 'truck', title: 'التوصيل من المحل', text: 'كل محل بيحدد شركة الشحن ومدته' },
  { icon: 'check', title: 'الدفع عند الاستلام', text: 'بتدفع لما الطلب يوصلك' },
  { icon: 'heart', title: 'محلات مراجَعة', text: 'كل محل بيوافق عليه دكان قبل ما يبيع' },
];

export const FOOTER_COLUMNS = [
  {
    title: 'اعرف المزيد عنا',
    links: [
      { label: 'من نحن' },
      { label: 'الوظائف' },
      { label: 'مدونة {brand}' },
      { label: 'برنامج الشركاء' },
    ],
  },
  {
    title: 'تسوق بثقة',
    links: [
      { label: 'سياسة الإرجاع' },
      { label: 'الشحن والتوصيل' },
      { label: 'الدفع الآمن' },
      { label: 'الضمان والصيانة' },
    ],
  },
  {
    title: 'كن شريكنا معنا',
    links: [
      { label: 'بِع على {brand}' },
      { label: '{brand} للأعمال' },
      { label: 'برنامج العمولة' },
      { label: 'الإعلان معنا' },
    ],
  },
  {
    title: 'نظام التصميم (UI/UX)',
    links: [
      { label: 'مكتبة المكوّنات' },
      { label: 'الألوان والخطوط' },
      { label: 'إرشادات الحركة' },
    ],
  },
];

export const PAY_METHODS = ['VISA', 'Mastercard', 'ميزة', 'Apple Pay', 'الدفع عند الاستلام'];
