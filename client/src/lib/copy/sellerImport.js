/**
 * رفع منتجات بملف: the seller's bulk import screen.
 *
 * The screen is a review, not a magic button, and the words say so: every line
 * here is about what the seller still has to look at before anything goes live.
 */
export const sellerImport = {
  'import.title': { ar: 'ارفع منتجاتك بملف', en: 'Upload your products as a file' },
  'import.subtitle': {
    ar: 'جهّز شيت فيه اسم المنتج والسعر والكمية والقسم، وارفعوا هنا. بنقرا الصفوف، وبنسود لك الوصف والقسم، وانت بتراجع كل صف قبل ما ينزل.',
    en: 'Put the product name, price, stock and category in a sheet and upload it. We read the rows and fill the description and category for you, and you review every row before it goes live.',
  },
  'import.choose': { ar: 'اختار ملف', en: 'Choose a file' },
  'import.formats': { ar: 'Excel أو CSV، لحد ٢٠٠ صف و٥ ميجا.', en: 'Excel or CSV, up to 200 rows and 5 MB.' },
  'import.reading': { ar: 'بنقرا الملف…', en: 'Reading the file…' },
  'import.summary': {
    ar: '{rows} صف، {images} محتاجين صورة، {prices} من غير سعر، {categories} من غير قسم.',
    en: '{rows} rows, {images} need a photo, {prices} without a price, {categories} without a category.',
  },
  'import.noAi': {
    ar: 'الكتابة الآلية مش متاحة دلوقتي، فالصفوف راجعة زي ما كتبتها. تقدر تكمّل الوصف بنفسك وتنزلهم.',
    en: 'The writing service is unavailable right now, so the rows came back as you wrote them. You can finish the descriptions yourself and still import them.',
  },
  'import.row': { ar: 'صف {number}', en: 'Row {number}' },
  'import.include': { ar: 'نزّل الصف ده', en: 'Import this row' },
  'import.name': { ar: 'الاسم', en: 'Name' },
  'import.price': { ar: 'السعر (ج.م)', en: 'Price (EGP)' },
  'import.stock': { ar: 'الكمية', en: 'Stock' },
  'import.category': { ar: 'القسم', en: 'Category' },
  'import.pickCategory': { ar: 'اختار قسم', en: 'Pick a category' },
  'import.description': { ar: 'الوصف', en: 'Description' },
  'import.needsPhoto': { ar: 'محتاج صورة', en: 'Needs a photo' },
  'import.noPrice': { ar: 'من غير سعر', en: 'No price' },
  'import.noCategory': { ar: 'من غير قسم', en: 'No category' },
  'import.commit': { ar: 'أنشئ {count} منتج', en: 'Create {count} products' },
  'import.committing': { ar: 'بننشئ المنتجات…', en: 'Creating the products…' },
  'import.drafts': {
    ar: 'المنتجات اتنشأت كمسودات. راجعها وانشرها من شاشة المنتجات.',
    en: 'The products were created as drafts. Review and publish them from your products screen.',
  },
  'import.created': { ar: 'اتنشأ {count} منتج', en: '{count} products created' },
  'import.failed': { ar: 'صفوف مانزلتش: {count}', en: 'Rows that did not go in: {count}' },
  'import.again': { ar: 'ارفع ملف تاني', en: 'Upload another file' },
  'import.goToProducts': { ar: 'روح لشاشة المنتجات', en: 'Go to products' },
  'import.failedTitle': { ar: 'الملف مش اتقرا', en: 'The file could not be read' },
  'import.failedBody': {
    ar: 'اتأكد إن الملف Excel أو CSV وفيه عمود للاسم، وجرّب تاني.',
    en: 'Check that the file is Excel or CSV and has a column for the product name, then try again.',
  },
  'import.tooLarge': { ar: 'الملف أكبر من ٥ ميجا.', en: 'The file is larger than 5 MB.' },
};
