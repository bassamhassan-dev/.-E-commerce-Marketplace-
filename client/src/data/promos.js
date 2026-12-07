/**
 * The promo rail: tall cards, one message each.
 *
 * Static for this slice, the same way HERO_SLIDES and the category tiles are.
 * The seam for an admin-managed source is this array: when the API grows a
 * promotions endpoint, this export becomes the fallback and the section reads
 * the same shape from the payload (id, tone, image, kicker, title, sub, offer,
 * category). Nothing in the component knows where the list came from.
 *
 * Every line here is something the store can actually honour today: no coupon
 * codes, no bank partners, no delivery promise, no dates. Prices quoted come
 * from the sample catalogue.
 */
export const PROMO_CARDS = [
  {
    id: 'kitchen',
    tone: 'ink',
    image: '/img/hero-home.jpg',
    alt: 'أدوات مطبخ وأجهزة منزلية',
    kicker: 'المنزل والمطبخ',
    title: 'بيتك أهدى وأرتب',
    sub: 'أدوات وأجهزة تفرق في يومك',
    category: 'home',
  },
  {
    id: 'coffee',
    tone: 'gold',
    image: '/img/f-carafe.jpg',
    alt: 'ترمس قهوة زجاجي',
    kicker: 'ركن القهوة',
    title: 'قهوة الصبح على أصولها',
    sub: 'ترمس وماكينة وكوباية تليق بيك',
    offer: { label: 'أسعار تبدأ من', value: '٢٤٩ ج.م' },
    category: 'home',
  },
  {
    id: 'sound',
    tone: 'ink',
    image: '/img/p-headphones.jpg',
    alt: 'سماعات رأس',
    kicker: 'إلكترونيات',
    title: 'صوت نقي بلا ضجيج',
    sub: 'سماعات وأجهزة صوت مختارة',
    category: 'electronics',
  },
  {
    id: 'cod',
    tone: 'ink2',
    image: '/img/hero-tech.jpg',
    alt: 'أجهزة إلكترونية على مكتب',
    kicker: 'اطمن وانت بتشتري',
    title: 'استلم واتفرج قبل ما تدفع',
    sub: 'الدفع عند الاستلام على كل الطلبات',
    offer: { label: 'الشحن', value: 'حسب المحافظة' },
  },
  {
    id: 'fashion',
    tone: 'paper',
    image: '/img/hero-fashion.jpg',
    alt: 'أزياء',
    kicker: 'الأزياء والموضة',
    title: 'لوك تلبسه كل يوم',
    sub: 'قطع سهلة ومريحة للشتا',
    category: 'fashion',
  },
  {
    id: 'gaming',
    tone: 'link',
    image: '/img/p-controller.jpg',
    alt: 'ذراع تحكم',
    kicker: 'ألعاب الفيديو',
    title: 'ليلتك مع الأصحاب',
    sub: 'أذرع تحكم وإكسسوارات',
    category: 'gaming',
  },
];
