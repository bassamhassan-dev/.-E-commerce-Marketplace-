/**
 * The storefront: the hero, the shelves, the grid and the cards.
 *
 * Nothing here names a product or a shop. Those arrive from the API with both
 * languages on them; this is the page's own voice around them.
 */
export const home = {
  'hero.label': { ar: 'عروض مختارة', en: 'Selected offers' },
  'hero.prev': { ar: 'الشريحة السابقة', en: 'Previous slide' },
  'hero.next': { ar: 'الشريحة التالية', en: 'Next slide' },
  'hero.pick': { ar: 'اختيار الشريحة', en: 'Choose a slide' },
  'hero.slide': { ar: 'الشريحة {n}', en: 'Slide {n}' },

  'grid.searchResults': { ar: 'نتائج البحث عن «{q}»', en: 'Results for “{q}”' },
  'grid.storeProducts': { ar: 'منتجات متجر {store}', en: 'Products from {store}' },
  'grid.categoryProducts': { ar: 'منتجات القسم', en: 'Products in this category' },
  'grid.newest': { ar: 'وصل حديثاً', en: 'Just arrived' },
  'grid.forYou': { ar: 'مختارات لك', en: 'Picked for you' },

  'grid.emptySearch': { ar: 'مفيش نتائج لـ «{q}»', en: 'No results for “{q}”' },
  'grid.emptyStore': { ar: 'مفيش منتجات في متجر {store}', en: 'No products in {store}' },
  'grid.emptyCategory': { ar: 'مفيش منتجات في القسم ده', en: 'No products in this category' },
  'grid.emptyAll': { ar: 'مفيش منتجات للعرض دلوقتي', en: 'Nothing on show right now' },

  'grid.emptySearchDetail': {
    ar: 'جرّب كلمة أقصر أو كلمة تانية، أو ابدأ من قسم واتفرج على اللي فيه.',
    en: 'Try a shorter or a different word, or start from a category and browse it.',
  },
  'grid.emptyStoreDetail': {
    ar: 'المتجر ده مش عارض حاجة في القسم اللي اخترته دلوقتي.',
    en: 'This shop has nothing in the category you picked right now.',
  },
  'grid.emptyDetail': {
    ar: 'جرّب قسم تاني، أو ارجع بعد شوية.',
    en: 'Try another category, or come back in a while.',
  },

  'grid.showingStore': { ar: 'بتشوف منتجات {store}', en: 'Showing products from {store}' },
  'grid.clearStore': { ar: 'إلغاء تصفية المتجر', en: 'Clear the shop filter' },
  'grid.filterByCategory': { ar: 'تصفية حسب القسم', en: 'Filter by category' },
  'grid.failed': {
    ar: 'المنتجات مش راضية تتحمّل دلوقتي. جرّب تحمّلها تاني.',
    en: 'The products will not load right now. Try loading them again.',
  },
  'grid.showAll': { ar: 'اعرض كل المنتجات', en: 'Show every product' },
  'grid.browseCategories': { ar: 'تصفّح الأقسام', en: 'Browse the categories' },
  'grid.showingOf': {
    ar: 'بتشوف {shown} من {total} منتج',
    en: 'Showing {shown} of {total} products',
  },
  'grid.allOf': { ar: 'دي كل المنتجات — {total} منتج', en: 'That is all of them: {total} products' },
  'grid.loadingMore': { ar: 'بنجيب المزيد…', en: 'Loading more…' },
  'grid.more': { ar: 'شوف المزيد', en: 'See more' },

  'card.addedToCart': { ar: 'أُضيف إلى العربة: {title}', en: 'Added to the cart: {title}' },
  'card.discount': { ar: 'خصم {off}%', en: '{off}% off' },
  'card.addedWishlist': { ar: 'أُضيف إلى المفضلة', en: 'Added to the wishlist' },
  'card.addWishlist': { ar: 'أضف إلى المفضلة', en: 'Add to the wishlist' },
  'card.addToCartLabel': { ar: 'أضف {title} إلى العربة', en: 'Add {title} to the cart' },
  'card.flash': { ar: 'عرض خاطف • كمية محدودة', en: 'Flash deal • limited stock' },
  'card.reviews': { ar: '({count} تقييم)', en: '({count} reviews)', enOne: '({count} review)' },
  'card.currency': { ar: 'ج.م', en: 'EGP' },
  'card.addToCart': { ar: 'أضف إلى العربة', en: 'Add to the cart' },
  'card.inCart': { ar: 'في العربة', en: 'In the cart' },
  'card.inCartLabel': { ar: 'إزالة {title} من العربة', en: 'Remove {title} from the cart' },
  'card.removedFromCart': { ar: 'اتشالت من العربة: {title}', en: 'Removed from the cart: {title}' },
  'card.cantAdd': {
    ar: 'الحاجة دي مش متاحة للشراء دلوقتي.',
    en: 'This item cannot be bought right now.',
  },

  'section.seeAll': { ar: 'شوف الكل', en: 'See all' },
  'section.retry': { ar: 'حاول تاني', en: 'Try again' },
  'section.loading': { ar: 'بيتحمّل', en: 'Loading' },
  'section.shelvesLoading': { ar: 'رفوف بتتحمّل', en: 'Shelves loading' },
  'section.tilesLoading': { ar: 'أقسام بتتحمّل', en: 'Categories loading' },

  'count.products': { ar: '{count} منتج', en: '{count} products', enOne: '{count} product' },

  'promos.title': { ar: 'حاجات تستاهل تشوفها', en: 'Worth a look' },
  'promos.cards': {
    ar: 'كروت العروض، استخدم أسهم الكيبورد أو اسحب',
    en: 'Offer cards: use the arrow keys or drag',
  },
  'promos.more': { ar: 'كروت أكتر', en: 'More cards' },

  'shelf.bestSellers': { ar: 'الأكثر مبيعاً', en: 'Best sellers' },
  'window.label': { ar: 'شباك دكان', en: 'The Dokkan window' },
  'door.label': { ar: 'باب دكان', en: 'The Dokkan door' },
  'wishlist.subtitle': {
    ar: 'اللي حافظه لبعدين. السعر بيتحدّث مع المتجر، والحاجة اللي اتشالت من المتجر بتختفي لوحدها.',
    en: 'What you kept for later. The price follows the shop, and something the shop drops disappears on its own.',
  },
  'wishlist.signedOutTitle': { ar: 'سجّل دخولك عشان تشوف مفضلتك', en: 'Sign in to see your wishlist' },
  'wishlist.failedTitle': { ar: 'مش عارفين نجيب المفضلة دلوقتي', en: 'We cannot load the wishlist right now' },
  'wishlist.emptyTitle': { ar: 'المفضلة فاضية', en: 'Your wishlist is empty' },
  'wishlist.signedOutBody': {
    ar: 'المفضلة بتتحفظ على حسابك، فسجّل دخولك وارجع تاني.',
    en: 'The wishlist is kept on your account, so sign in and come back.',
  },
  'wishlist.failedBody': { ar: 'جرّب تحدّد الصفحة تاني.', en: 'Try loading the page again.' },
  'wishlist.emptyBody': {
    ar: 'اضغط القلب على أي منتج وهتلاقيه هنا في المرة الجاية.',
    en: 'Tap the heart on any product and you will find it here next time.',
  },
  'wishlist.signIn': { ar: 'تسجيل الدخول', en: 'Sign in' },
  'suggest.product': { ar: 'منتج', en: 'Product' },
  'suggest.category': { ar: 'قسم', en: 'Section' },
  'suggest.store': { ar: 'متجر', en: 'Shop' },
};
