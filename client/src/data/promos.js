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
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-home.jpg',
    alt: { ar: 'أدوات مطبخ وأجهزة منزلية', en: 'Kitchen tools and home appliances' },
    kicker: { ar: 'المنزل والمطبخ', en: 'Home and kitchen' },
    title: { ar: 'بيتك أهدى وأرتب', en: 'A calmer, tidier home' },
    sub: { ar: 'أدوات وأجهزة تفرق في يومك', en: 'Tools and appliances that change your day' },
    category: 'home',
  },
  {
    id: 'coffee',
    tone: 'gold',
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/f-carafe.jpg',
    alt: { ar: 'ترمس قهوة زجاجي', en: 'Glass coffee carafe' },
    kicker: { ar: 'ركن القهوة', en: 'The coffee corner' },
    title: { ar: 'قهوة الصبح على أصولها', en: 'Mornings, done properly' },
    sub: { ar: 'ترمس وماكينة وكوباية تليق بيك', en: 'A carafe, a machine and a cup that fit you' },
    offer: { label: { ar: 'أسعار تبدأ من', en: 'Prices from' }, value: { ar: '٢٤٩ ج.م', en: '249 EGP' } },
    category: 'home',
  },
  {
    id: 'sound',
    tone: 'ink',
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-headphones.jpg',
    alt: { ar: 'سماعات رأس', en: 'Headphones' },
    kicker: { ar: 'إلكترونيات', en: 'Electronics' },
    title: { ar: 'صوت نقي بلا ضجيج', en: 'Clean sound, no noise' },
    sub: { ar: 'سماعات وأجهزة صوت مختارة', en: 'Headphones and audio picked for you' },
    category: 'electronics',
  },
  {
    id: 'cod',
    tone: 'ink2',
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-tech.jpg',
    alt: { ar: 'أجهزة إلكترونية على مكتب', en: 'Electronics on a desk' },
    kicker: { ar: 'اطمن وانت بتشتري', en: 'Buy with confidence' },
    title: { ar: 'استلم واتفرج قبل ما تدفع', en: 'See it before you pay' },
    sub: { ar: 'الدفع عند الاستلام على كل الطلبات', en: 'Cash on delivery on every order' },
    offer: { label: { ar: 'الشحن', en: 'Shipping' }, value: { ar: 'حسب المحافظة', en: 'By governorate' } },
  },
  {
    id: 'fashion',
    tone: 'paper',
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/hero-fashion.jpg',
    alt: { ar: 'أزياء', en: 'Fashion' },
    kicker: { ar: 'الأزياء والموضة', en: 'Fashion' },
    title: { ar: 'لوك تلبسه كل يوم', en: 'A look you wear every day' },
    sub: { ar: 'قطع سهلة ومريحة للشتا', en: 'Easy, comfortable pieces for winter' },
    category: 'fashion',
  },
  {
    id: 'gaming',
    tone: 'link',
    image: 'https://res.cloudinary.com/yjarka40/image/upload/dokkan/img/p-controller.jpg',
    alt: { ar: 'ذراع تحكم', en: 'Controller' },
    kicker: { ar: 'ألعاب الفيديو', en: 'Video games' },
    title: { ar: 'ليلتك مع الأصحاب', en: 'Your night with friends' },
    sub: { ar: 'أذرع تحكم وإكسسوارات', en: 'Controllers and accessories' },
    category: 'gaming',
  },
];
