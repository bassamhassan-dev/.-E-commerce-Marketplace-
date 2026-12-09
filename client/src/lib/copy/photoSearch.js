/**
 * البحث بالصورة: the photo search dialog.
 *
 * The unavailable line is about the server and not about the shopper's photo,
 * and it is only for the server being unable to answer: no key configured, the
 * provider down, a timeout. A photo the server could not read is a different
 * sentence, because telling someone their picture was bad when the provider was
 * simply down would be a lie, and so would the reverse.
 */
export const photoSearch = {
  'photo.open': { ar: 'ابحث بالصورة', en: 'Search by photo' },
  'photo.title': { ar: 'ابحث عن منتج بصورة', en: 'Find a product with a photo' },
  'photo.hint': {
    ar: 'ارفع صورة المنتج، ونجيب لك أقرب اللي في المتجر. البحث بالصورة بيحتاج تكون داخل حسابك.',
    en: 'Upload a photo of the product and we will bring the closest matches in the shop. Photo search needs you to be signed in.',
  },
  'photo.pick': { ar: 'اختر صورة', en: 'Choose a photo' },
  'photo.change': { ar: 'صورة تانية', en: 'Another photo' },
  'photo.working': { ar: 'بندوّر على الصورة…', en: 'Looking at your photo…' },
  'photo.results': { ar: 'أقرب {count} نتيجة', en: 'Closest {count} matches' },
  'photo.similarity': { ar: '{percent}٪ تشابه', en: '{percent}% match' },
  'photo.none': {
    ar: 'مفيش حاجة قريبة من الصورة دي. جرّب صورة أوضح، أو ابحث بالكلمة.',
    en: 'Nothing close to this photo. Try a clearer photo, or search by word.',
  },
  'photo.failedTitle': { ar: 'البحث بالصورة مش متاح دلوقتي', en: 'Photo search is unavailable right now' },
  'photo.failedBody': {
    ar: 'السيرفر مش قادر يقرا الصورة في اللحظة دي. البحث بالكلمة شغال عادي.',
    en: 'The server cannot read the photo right now. Searching by word still works.',
  },
  'photo.busy': {
    ar: 'جربت كتير في وقت قصير. استنى دقيقة وجرّب تاني.',
    en: 'Too many tries in a short time. Wait a minute and try again.',
  },
  'photo.needSignIn': {
    ar: 'سجّل دخولك الأول عشان تبحث بالصورة.',
    en: 'Sign in first to search by photo.',
  },
  'photo.textFallback': { ar: 'ابحث بالكلمة بدل الصورة', en: 'Search by word instead' },
  'photo.notImage': { ar: 'الملف ده مش صورة.', en: 'That file is not an image.' },
  'photo.badTitle': { ar: 'الصورة دي مجابتش نتيجة', en: 'That photo did not go through' },
  'photo.unreadable': {
    ar: 'مقدرناش نقرا الصورة دي. جرّب صورة تانية أوضح، أو ابحث بالكلمة.',
    en: 'We could not read that photo. Try a clearer one, or search by word.',
  },
  'photo.tooLarge': {
    ar: 'الصورة كبيرة أوي. اختار صورة أقل من ١٢ ميجا.',
    en: 'That photo is too large. Choose one under 12 MB.',
  },
  'photo.saw': { ar: 'اللي شفناه في الصورة: {text}', en: 'What we saw in the photo: {text}' },
};
