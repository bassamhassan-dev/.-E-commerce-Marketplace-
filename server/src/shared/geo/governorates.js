/**
 * The 27 governorates, as a fixed list with a stable slug. Shipping is priced
 * per governorate, so the slug is what an address stores and what a store's
 * rate table is keyed by - never a free-text name that two people spell
 * differently.
 */
export const GOVERNORATES = Object.freeze([
  { slug: 'cairo', ar: 'القاهرة', en: 'Cairo' },
  { slug: 'giza', ar: 'الجيزة', en: 'Giza' },
  { slug: 'alexandria', ar: 'الإسكندرية', en: 'Alexandria' },
  { slug: 'qalyubia', ar: 'القليوبية', en: 'Qalyubia' },
  { slug: 'port-said', ar: 'بورسعيد', en: 'Port Said' },
  { slug: 'suez', ar: 'السويس', en: 'Suez' },
  { slug: 'ismailia', ar: 'الإسماعيلية', en: 'Ismailia' },
  { slug: 'damietta', ar: 'دمياط', en: 'Damietta' },
  { slug: 'dakahlia', ar: 'الدقهلية', en: 'Dakahlia' },
  { slug: 'sharqia', ar: 'الشرقية', en: 'Sharqia' },
  { slug: 'gharbia', ar: 'الغربية', en: 'Gharbia' },
  { slug: 'monufia', ar: 'المنوفية', en: 'Monufia' },
  { slug: 'beheira', ar: 'البحيرة', en: 'Beheira' },
  { slug: 'kafr-el-sheikh', ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  { slug: 'fayoum', ar: 'الفيوم', en: 'Fayoum' },
  { slug: 'beni-suef', ar: 'بني سويف', en: 'Beni Suef' },
  { slug: 'minya', ar: 'المنيا', en: 'Minya' },
  { slug: 'asyut', ar: 'أسيوط', en: 'Asyut' },
  { slug: 'sohag', ar: 'سوهاج', en: 'Sohag' },
  { slug: 'qena', ar: 'قنا', en: 'Qena' },
  { slug: 'luxor', ar: 'الأقصر', en: 'Luxor' },
  { slug: 'aswan', ar: 'أسوان', en: 'Aswan' },
  { slug: 'red-sea', ar: 'البحر الأحمر', en: 'Red Sea' },
  { slug: 'new-valley', ar: 'الوادي الجديد', en: 'New Valley' },
  { slug: 'matrouh', ar: 'مطروح', en: 'Matrouh' },
  { slug: 'north-sinai', ar: 'شمال سيناء', en: 'North Sinai' },
  { slug: 'south-sinai', ar: 'جنوب سيناء', en: 'South Sinai' },
]);

export const GOVERNORATE_SLUGS = Object.freeze(GOVERNORATES.map((item) => item.slug));

export function isGovernorate(value) {
  return GOVERNORATE_SLUGS.includes(value);
}

export function governorateName(slug) {
  const found = GOVERNORATES.find((item) => item.slug === slug);

  return found ? { ar: found.ar, en: found.en } : null;
}
