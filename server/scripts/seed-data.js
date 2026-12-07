/**
 * The demo catalogue: the tree the menu is built from, the shops that fill it,
 * and the products behind it.
 *
 * The tree is data here for the same reason it is data in the database: the
 * header's mega-menu, the search bar's category list and the grid's chips all
 * read the same rows, so nothing in the UI is a hand-written copy of this file.
 *
 * Fifteen roots with real depth under them, because a marketplace that shows
 * four shelves reads as a demo. Where two names would have meant one shelf,
 * there is one shelf: personal care lives only under الجمال, bedding only under
 * أثاث, kids' clothes only under مستلزمات أطفال, sports shoes only under رياضة.
 * Smart watches and ordinary watches are two shelves because they are two
 * products. There is no عروض shelf: offers are the promo layer, not a category.
 *
 * A child marked `hidden: true` keeps its place in the tree but sells nothing,
 * because no honest photo existed for anything on it. A shelf with no products
 * is hidden from the menu by the storefront itself, so the tree never promises
 * an aisle that opens empty.
 *
 * Children are written [slug, ar, en]; products are written
 * [category, slug, sku, ar, en, description, price, compareAtPrice, stock, photo]
 * where photo indexes that child's list in PHOTOS.
 */

export const CATEGORIES = [
  { slug: 'electronics', ar: 'إلكترونيات', en: 'Electronics', children: [
    ['mobiles', 'موبايلات وتابلت', 'Phones & tablets'],
    ['laptops', 'لابتوبات', 'Laptops'],
    ['headphones', 'سماعات', 'Headphones'],
    ['tv-screens', 'شاشات وتليفزيونات', 'TVs & screens'],
    ['smartwatches', 'ساعات ذكية', 'Smartwatches'],
    ['cameras', 'كاميرات', 'Cameras'],
    ['cables-chargers', 'كابلات وشواحن', 'Cables & chargers'],
    ['audio', 'أجهزة صوت', 'Audio'],
    ['mobile-accessories', 'إكسسوارات موبايل', 'Phone accessories'],
  ] },
  { slug: 'fashion', ar: 'أزياء وموضة', en: 'Fashion & style', children: [
    ['women', 'حريمي', 'Women'],
    ['men', 'رجالي', 'Men'],
    ['kids-clothing', 'أطفال', 'Kids'],
    ['shoes', 'أحذية', 'Shoes'],
    ['bags', 'شنط', 'Bags'],
    ['watches', 'ساعات', 'Watches'],
    ['sunglasses', 'نظارات', 'Eyewear'],
    ['fashion-accessories', 'إكسسوارات', 'Accessories'],
  ] },
  { slug: 'home-kitchen', ar: 'المنزل والمطبخ', en: 'Home & kitchen', children: [
    ['appliances', 'أجهزة منزلية', 'Appliances'],
    ['kitchen-tools', 'أدوات مطبخ', 'Kitchen tools'],
    ['decor', 'ديكور', 'Decor'],
    ['storage', 'تخزين وتنظيم', 'Storage'],
    ['lighting', 'إضاءة', 'Lighting'],
    ['coffee-drinks', 'قهوة ومشروبات', 'Coffee & drinks'],
  ] },
  { slug: 'beauty', ar: 'الجمال والعناية', en: 'Beauty & care', children: [
    ['perfumes', 'عطور', 'Fragrance'],
    ['makeup', 'مكياج', 'Makeup'],
    ['skincare', 'عناية بالبشرة', 'Skincare'],
    ['haircare', 'عناية بالشعر', 'Hair care'],
    ['bodycare', 'عناية بالجسم', 'Body care'],
    ['beauty-tools', 'أدوات تجميل', 'Beauty tools'],
  ] },
  { slug: 'supermarket', ar: 'سوبر ماركت', en: 'Supermarket', children: [
    ['groceries', 'بقالة', 'Groceries'],
    ['dairy', 'ألبان وأجبان', 'Dairy'],
    ['drinks', 'مشروبات', 'Drinks'],
    ['frozen', 'مجمدات', 'Frozen'],
    ['cleaning', 'منظفات', 'Cleaning'],
    ['paper-goods', 'مستلزمات ورقية', 'Paper goods'],
  ] },
  { slug: 'sports', ar: 'رياضة ولياقة', en: 'Sports & fitness', children: [
    ['sportswear', 'ملابس رياضية', 'Sportswear'],
    ['sports-shoes', 'أحذية رياضية', 'Sports shoes'],
    ['gym-equipment', 'أجهزة تمرين', 'Gym equipment'],
    ['cardio', 'كارديو', 'Cardio'],
    ['supplements', 'مكملات غذائية', 'Supplements'],
    ['outdoor-sports', 'رياضات خارجية', 'Outdoor'],
  ] },
  { slug: 'gaming', ar: 'ألعاب فيديو', en: 'Gaming', children: [
    ['playstation', 'بلايستيشن', 'PlayStation'],
    ['xbox', 'إكس بوكس', 'Xbox'],
    ['nintendo', 'نينتندو', 'Nintendo'],
    ['video-games', 'ألعاب', 'Games'],
    ['gaming-accessories', 'إكسسوارات', 'Accessories'],
    ['gaming-chairs', 'كراسي وطاولات', 'Chairs & desks'],
  ] },
  { slug: 'books', ar: 'كتب وأدوات مكتبية', en: 'Books & stationery', children: [
    ['arabic-books', 'كتب عربية', 'Arabic books'],
    ['english-books', 'كتب إنجليزية', 'English books'],
    ['school-supplies', 'أدوات مدرسية', 'School supplies'],
    ['stationery', 'مكتبية', 'Stationery'],
    ['notebooks', 'مذكرات ودفاتر', 'Notebooks'],
    ['art-printing', 'طباعة وفنون', 'Art & printing'],
  ] },
  { slug: 'baby', ar: 'مستلزمات أطفال', en: 'Baby & kids', children: [
    ['baby-clothing', 'ملابس أطفال', 'Baby clothes'],
    ['baby-shoes', 'أحذية أطفال', 'Baby shoes'],
    ['toys', 'لعب أطفال', 'Toys'],
    ['strollers', 'عربيات أطفال', 'Strollers'],
    ['feeding', 'مستلزمات رضاعة', 'Feeding'],
    ['diapers', 'حفاضات ومناديل', 'Nappies & wipes', true],
    ['newborn', 'مستلزمات المولود', 'Newborn'],
  ] },
  { slug: 'cars', ar: 'سيارات وإكسسوارات', en: 'Cars & accessories', children: [
    ['car-accessories', 'إكسسوارات سيارات', 'Car accessories'],
    ['oils', 'زيوت وسوائل', 'Oils & fluids'],
    ['tires', 'إطارات', 'Tyres'],
    ['batteries', 'بطاريات', 'Batteries'],
    ['car-care', 'غسيل وعناية', 'Washing & care', true],
    ['car-tools', 'أدوات سيارة', 'Car tools'],
  ] },
  { slug: 'tools', ar: 'أدوات وعدد', en: 'Tools & hardware', children: [
    ['hand-tools', 'أدوات يدوية', 'Hand tools'],
    ['power-tools', 'أدوات كهربائية', 'Power tools'],
    ['tools-hardware', 'عدد وأدوات', 'Hardware'],
    ['paint', 'دهانات', 'Paint'],
    ['plumbing-electrical', 'سباكة وكهرباء', 'Plumbing & electrical'],
    ['safety', 'مستلزمات أمان', 'Safety'],
  ] },
  { slug: 'furniture', ar: 'أثاث ومفروشات', en: 'Furniture', children: [
    ['bedding', 'مفروشات', 'Bedding'],
    ['sofas', 'كنب', 'Sofas'],
    ['bedroom', 'غرف نوم', 'Bedroom'],
    ['office-chairs', 'مكاتب وكراسي', 'Desks & chairs'],
    ['tables', 'طاولات', 'Tables'],
    ['curtains', 'ستائر', 'Curtains'],
  ] },
  { slug: 'health', ar: 'صحة وصيدلية', en: 'Health & pharmacy', children: [
    ['vitamins', 'فيتامينات', 'Vitamins'],
    ['medical-supplies', 'مستلزمات طبية', 'Medical supplies'],
    ['first-aid', 'إسعافات أولية', 'First aid'],
    ['health-devices', 'أجهزة قياس', 'Health devices'],
    ['oral-care', 'عناية بالفم', 'Oral care'],
  ] },
  { slug: 'pets', ar: 'حيوانات أليفة', en: 'Pets', children: [
    ['dog-food', 'طعام كلاب', 'Dog food'],
    ['cat-food', 'طعام قطط', 'Cat food'],
    ['pet-supplies', 'مستلزمات', 'Supplies'],
    ['pet-toys', 'ألعاب', 'Toys'],
    ['pet-care', 'عناية', 'Grooming'],
  ] },
  { slug: 'garden', ar: 'مزرعة وحدائق', en: 'Garden & outdoor', children: [
    ['plants', 'نباتات', 'Plants'],
    ['planters', 'أواني زراعة', 'Planters'],
    ['garden-tools', 'أدوات حديقة', 'Garden tools'],
    ['grills', 'شوايات', 'Grills'],
    ['outdoor-supplies', 'مستلزمات خارجية', 'Outdoor living'],
  ] },
];

/**
 * One shop per range, so the store filter reads like a market and not like one
 * seller with fifteen aisles. `roots` is which top-level categories a shop
 * sells in; a product belongs to the shop that owns its root.
 */
export const STORES = [
  { key: 'al-noor-electronics', name: 'النور إلكترونيكس', email: 'seller@example.com', phone: '01012345678',
    description: 'موبايلات ولابتوبات وشاشات وإكسسوارات، بضمان محلي وتوصيل لكل المحافظات', roots: ['electronics'] },
  { key: 'dokkan-style', name: 'دكان ستايل', email: 'seller2@example.com', phone: '01023456789',
    description: 'ملابس وأحذية وشنط وساعات ونظارات، تشكيلة واحدة لكل يوم', roots: ['fashion'] },
  { key: 'dokkan-home', name: 'بيت دكان', email: 'seller3@example.com', phone: '01034567890',
    description: 'أجهزة وأدوات للمطبخ، وأثاث ومفروشات للبيت كله', roots: ['home-kitchen', 'furniture'] },
  { key: 'dokkan-beauty', name: 'دار الجمال', email: 'seller4@example.com', phone: '01045678901',
    description: 'عطور ومكياج وعناية، ومستلزمات صحية من الصيدلية', roots: ['beauty', 'health'] },
  { key: 'dokkan-market', name: 'سوق الأمانة', email: 'seller5@example.com', phone: '01056789012',
    description: 'بقالة وألبان ومشروبات ومجمدات ومنظفات، طلب البيت في مرة واحدة', roots: ['supermarket'] },
  { key: 'dokkan-sport', name: 'سبورت لاين', email: 'seller6@example.com', phone: '01067890123',
    description: 'ملابس وأحذية رياضية وأجهزة تمرين ومكملات، لكل مستوى', roots: ['sports'] },
  { key: 'dokkan-games', name: 'بلاي هَب', email: 'seller7@example.com', phone: '01078901234',
    description: 'أجهزة ألعاب وألعاب وإكسسوارات وكراسي لاعبين', roots: ['gaming'] },
  { key: 'dokkan-books', name: 'مكتبة القلم', email: 'seller8@example.com', phone: '01089012345',
    description: 'كتب عربية وإنجليزية، وأدوات مدرسية ومكتبية وفنون', roots: ['books'] },
  { key: 'dokkan-kids', name: 'عالم الصغار', email: 'seller9@example.com', phone: '01090123456',
    description: 'ملابس وأحذية ولعب أطفال، وعربيات ومستلزمات المولود', roots: ['baby'] },
  { key: 'dokkan-garage', name: 'جراج ستور', email: 'seller10@example.com', phone: '01101234567',
    description: 'إكسسوارات وزيوت وإطارات وبطاريات وأدوات للسيارة', roots: ['cars'] },
  { key: 'dokkan-tools', name: 'بيت العدد', email: 'seller11@example.com', phone: '01112345678',
    description: 'عدد وأدوات يدوية وكهربائية، ودهانات ومستلزمات سباكة وأمان', roots: ['tools'] },
  { key: 'dokkan-pets', name: 'رفيق الحيوان', email: 'seller12@example.com', phone: '01123456789',
    description: 'أكل ومستلزمات وألعاب وعناية للكلاب والقطط', roots: ['pets'] },
  { key: 'dokkan-garden', name: 'الحديقة', email: 'seller13@example.com', phone: '01134567890',
    description: 'نباتات وأواني زراعة وأدوات حديقة وشوايات ومستلزمات خارجية', roots: ['garden'] },
];

/**
 * Each child's photos, in the order its products use them. A photo is the
 * object it sells: CC0 stock shots from StockSnap, or the repo's own product
 * images under client/public/img. One good photo is reused across the two or
 * three products of a shelf rather than dressing a product in a wrong picture.
 */
export const PHOTOS = {
  'mobiles': [
    'https://cdn.stocksnap.io/img-thumbs/960w/phone-mockup_X61BLU7P3E.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/iphone-device_KRMOSAYCZ4.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/browsing-smartphone_WPGZQBIUMN.jpg',
  ],
  'laptops': [
    'https://cdn.stocksnap.io/img-thumbs/960w/computer-power_R8N7JNCDF6.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/top-workspace_95I2IUOQ8A.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/laptop-sunglasses_GYJS4Y2TS7.jpg',
  ],
  'headphones': [
    'https://cdn.stocksnap.io/img-thumbs/960w/headphones-desk_KKOQ2ZWHO1.jpg',
    '/img/p-headphones.jpg',
    '/img/p-earbuds.jpg',
  ],
  'tv-screens': [
    'https://cdn.stocksnap.io/img-thumbs/960w/gamer-controller_BA8GFCHSCB.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/domain-seo_KIJQ4DNA7K.jpg',
  ],
  'smartwatches': [
    'https://cdn.stocksnap.io/img-thumbs/960w/photography-gear_Z5IW9QEFL6.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/photography-gear_JWLAREMHME.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/top-workspace_XJN5SPL3IM.jpg',
  ],
  'cameras': [
    'https://cdn.stocksnap.io/img-thumbs/960w/smartphone-camera_TBGNSSQV6B.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/helios-analog_ZCIZ1AWXTC.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/camera-studio_PDNKBKWJFI.jpg',
  ],
  'cables-chargers': [
    'https://cdn.stocksnap.io/img-thumbs/960w/usb-cord_TTBFURTXUE.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/external-hard_BLWYBLZDHI.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/computer-usb_SJ9EBFPFKQ.jpg',
  ],
  'audio': [
    'https://cdn.stocksnap.io/img-thumbs/960w/airplane-business_H5TLNG9NAW.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/notebook-headphones_QSLCDYFLDX.jpg',
  ],
  'mobile-accessories': [
    'https://cdn.stocksnap.io/img-thumbs/960w/black-leather_XKXKC5A8VO.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/makeup-bag_DEFVENVICA.jpg',
  ],
  'women': [
    'https://cdn.stocksnap.io/img-thumbs/960w/woman-dress_Y7ZLC3TCNL.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/weddingceremony-bride_PHUDUMBCHR.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/woman-summer_06JTQEB40Y.jpg',
  ],
  'men': [
    'https://cdn.stocksnap.io/img-thumbs/960w/confident-business_TMACJ6VLZH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/man-thinking_XMVAPV5XQT.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/confident-business_4Q1S53WMQ6.jpg',
  ],
  'kids-clothing': [
    'https://cdn.stocksnap.io/img-thumbs/960w/clothes-shirts_BD2F94946C.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/clothespins-clothesline_OT1TVJWGWB.jpg',
  ],
  'shoes': [
    'https://cdn.stocksnap.io/img-thumbs/960w/relaxing-shoes_MU4URIRI2V.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/man-holding_ZMX5OHO8MG.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/heels-flower_OYB0IZTBTV.jpg',
  ],
  'bags': [
    'https://cdn.stocksnap.io/img-thumbs/960w/purse-bag_ZUHVDUIUWN.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/woman-fresh_JECZQ1QNZM.jpg',
  ],
  'watches': [
    'https://cdn.stocksnap.io/img-thumbs/960w/smartwatch-gps_XW2IM1GSYM.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/applewatch-texture_XYKQTOJVAL.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/wood-watch_IVZDQN85VY.jpg',
  ],
  'sunglasses': [
    'https://cdn.stocksnap.io/img-thumbs/960w/laptop-sunglasses_GYJS4Y2TS7.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/sunglasses-watch_MCT2ZQMPVF.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/flatlay-beach_OGSC34NCFC.jpg',
  ],
  'fashion-accessories': [
    'https://cdn.stocksnap.io/img-thumbs/960w/engagement-ring_V4FAD9T5UZ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/woman-portrait_NOLEJBKUEZ.jpg',
  ],
  'appliances': [
    'https://cdn.stocksnap.io/img-thumbs/960w/kitchen-teapot_ND9JSEK2QN.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/technology-electronics_0VPHDKU2FJ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/gas-stove_GRWEDXQU7I.jpg',
  ],
  'kitchen-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/house-home_SG5BA6JI8V.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/collection-wooden_JH2VUEOLAM.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/kitchen-utensils_F908L9RJSI.jpg',
  ],
  'decor': [
    'https://cdn.stocksnap.io/img-thumbs/960w/plant-home_TDAU1ERCD4.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/flower-vase_QP5UTFKAVE.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/porch-light_RTLCYNH4HP.jpg',
  ],
  'storage': [
    'https://cdn.stocksnap.io/img-thumbs/960w/container-stack_NDCVBXJMDJ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/wooden-hangers_LTQSRPX2A4.jpg',
  ],
  'lighting': [
    'https://cdn.stocksnap.io/img-thumbs/960w/rustic-exterior_HUBGFII9G7.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/candle-lamp_EE7HU99SNF.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/flower-arrangement_XA8WQKJEV9.jpg',
  ],
  'coffee-drinks': [
    'https://cdn.stocksnap.io/img-thumbs/960w/barista-pourover_6B1SUAYDO1.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/cafe-window_NDIQFBYIHR.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/barista-pouring_MD4L58LL1E.jpg',
  ],
  'perfumes': [
    'https://cdn.stocksnap.io/img-thumbs/960w/chanel-perfume_KFMR70XLYS.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/perfume-bottle_0BZ1W3NNQK.jpg',
  ],
  'makeup': [
    'https://cdn.stocksnap.io/img-thumbs/960w/beauty-makeup_MKGGIJ360Q.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/makeup-brush_K00RNBNJGC.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/makeup-flatlay_J2R3UTFJVN.jpg',
  ],
  'skincare': [
    'https://cdn.stocksnap.io/img-thumbs/960w/bath-soap_BAP2TUBT3D.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bath-soap_BXMC5UNN4G.jpg',
  ],
  'haircare': [
    'https://cdn.stocksnap.io/img-thumbs/960w/blowdryer-longhair_A1AA9A2464.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/hair-cut_ASMG0XOU6M.jpg',
  ],
  'bodycare': [
    'https://cdn.stocksnap.io/img-thumbs/960w/spa-wellness_PL9R5H2KKH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bath-soap_BAP2TUBT3D.jpg',
  ],
  'beauty-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/paint-brushes_WVNURCWZVS.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/paint-brushes_Q1WF543QIR.jpg',
  ],
  'groceries': [
    'https://cdn.stocksnap.io/img-thumbs/960w/isolated-blueberries_AAMDY9MGW8.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/sliced-fruit_BT8WAUNOSF.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/basket-groceries_CUPJ7AU7JD.jpg',
  ],
  'dairy': [
    'https://cdn.stocksnap.io/img-thumbs/960w/cheese-board_AOUHXQUXDO.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/cheese-plate_IQ0C4H1WXV.jpg',
  ],
  'drinks': [
    'https://cdn.stocksnap.io/img-thumbs/960w/healthy-fruit_Q0ZBYNJA8Q.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/alcohol-cocktail_NEKGIFYCL4.jpg',
  ],
  'frozen': [
    'https://cdn.stocksnap.io/img-thumbs/960w/icecream-chocolate_UTHL4VX1AY.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/icecream-fancy_FKFD5W2X3E.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/cream-popsicle_NOLVOO0PX6.jpg',
  ],
  'cleaning': [
    'https://cdn.stocksnap.io/img-thumbs/960w/mop-sweeping_J4C1WJDMMU.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/photographer-cleaning_X6FGVKGUNJ.jpg',
  ],
  'paper-goods': [
    'https://cdn.stocksnap.io/img-thumbs/960w/paper-tissue_EV72FPAYVV.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/antique-bathroom_NLS7MTPBNY.jpg',
  ],
  'sportswear': [
    'https://cdn.stocksnap.io/img-thumbs/960w/athlete-resting_UGDKTRWPD9.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/mom-yoga_9J5ZANICYK.jpg',
  ],
  'sports-shoes': [
    'https://cdn.stocksnap.io/img-thumbs/960w/active-senior_8ZBMHZU4HO.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/sport-running_FBPM4WF6LQ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/relaxing-shoes_MU4URIRI2V.jpg',
  ],
  'gym-equipment': [
    'https://cdn.stocksnap.io/img-thumbs/960w/weights-fitness_3H89EH3WIJ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/fitness-weights_9FOM4OTWR9.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/gym-weights_SRWV8BAHE6.jpg',
  ],
  'cardio': [
    'https://cdn.stocksnap.io/img-thumbs/960w/bike-bicycle_1E5I5YBCEU.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bicycle-bike_EAYRJAXV9F.jpg',
  ],
  'supplements': [
    'https://cdn.stocksnap.io/img-thumbs/960w/tablets-pills_LT8Q65T7MA.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/pills-medicine_LKM1T38B6S.jpg',
  ],
  'outdoor-sports': [
    'https://cdn.stocksnap.io/img-thumbs/960w/bonfire-fire_4AF5334883.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/couple-camping_ZIEGKSHIRP.jpg',
  ],
  'playstation': [
    'https://cdn.stocksnap.io/img-thumbs/960w/controller-videogames_OZ4IBMDS8E.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/gaming-playstationcontroller_EDD56D3A69.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/playstation-controller_KNGGDD5B6M.jpg',
  ],
  'xbox': [
    'https://cdn.stocksnap.io/img-thumbs/960w/xbox-controller_K0Q71RWAZQ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/xbox-controller_N37RJ5IIPO.jpg',
  ],
  'nintendo': [
    'https://cdn.stocksnap.io/img-thumbs/960w/video-game_6MQCVSOWVZ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/gamer-controller_BA8GFCHSCB.jpg',
  ],
  'video-games': [
    'https://cdn.stocksnap.io/img-thumbs/960w/blackandwhite-hand_PXRTGUA1NC.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/video-game_UXVE8KR1TN.jpg',
  ],
  'gaming-accessories': [
    'https://cdn.stocksnap.io/img-thumbs/960w/headphones-desk_KKOQ2ZWHO1.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/headphones-headset_NV7H1CLTC2.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/virtual-reality_PFHFKXTMYD.jpg',
  ],
  'gaming-chairs': [
    'https://cdn.stocksnap.io/img-thumbs/960w/computer-keyboard_VP98M357OV.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/man-reading_ZFXOL3SWUB.jpg',
  ],
  'arabic-books': [
    'https://cdn.stocksnap.io/img-thumbs/960w/books-oldbooks_ZMINJHNLV1.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/books-oldbooks_EVVGI0TT1M.jpg',
  ],
  'english-books': [
    'https://cdn.stocksnap.io/img-thumbs/960w/book-page_T3JHPSOT40.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/blue-sunglasses_YG8WOIPLOU.jpg',
  ],
  'school-supplies': [
    'https://cdn.stocksnap.io/img-thumbs/960w/colored-markers_BLQRE2TAWD.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/office-supplies_SN8RTXD2LL.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/office-supplies_6NF8A6ZOQK.jpg',
  ],
  'stationery': [
    'https://cdn.stocksnap.io/img-thumbs/960w/background-fashion_S6RLOBPAOZ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/background-paper_R7IOD2W1ZU.jpg',
  ],
  'notebooks': [
    'https://cdn.stocksnap.io/img-thumbs/960w/iphone-ipad_URHMKVIMEC.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/pastel-notebook_RVSCT8QOS1.jpg',
  ],
  'art-printing': [
    'https://cdn.stocksnap.io/img-thumbs/960w/paint-supplies_0BDFNIEMFZ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/paint-brushes_YQSBGLABSM.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/paint-tube_YQBJGLGPPQ.jpg',
  ],
  'baby-clothing': [
    'https://cdn.stocksnap.io/img-thumbs/960w/baby-clothes_Q2NLOOVQBU.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/clothes-shirts_BD2F94946C.jpg',
  ],
  'baby-shoes': [
    'https://cdn.stocksnap.io/img-thumbs/960w/man-holding_ZMX5OHO8MG.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/heels-flower_OYB0IZTBTV.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/baby-shoes_AM0TUTSZ4U.jpg',
  ],
  'toys': [
    'https://cdn.stocksnap.io/img-thumbs/960w/children-toys_R8U6CVZ24Q.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/paper-puzzle_Z6NQG48GT0.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/red-vw_X31PJL2IGS.jpg',
  ],
  'strollers': [
    'https://cdn.stocksnap.io/img-thumbs/960w/barn-stroller_6DY9WEKPPB.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bridge-architecture_854JC26B8U.jpg',
  ],
  'feeding': [
    'https://cdn.stocksnap.io/img-thumbs/960w/runner-fitness_0DGQRWGB7I.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/colored-bottles_GKR7IL8PZO.jpg',
  ],
  'newborn': [
    'https://cdn.stocksnap.io/img-thumbs/960w/baby-crib_SITUKGWGWJ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/hand-finger_I98URJTH2H.jpg',
  ],
  'car-accessories': [
    'https://cdn.stocksnap.io/img-thumbs/960w/car-dashboard_G3UYYCGBTS.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/car-lot_WAKBRTUI8V.jpg',
  ],
  'oils': [
    'https://cdn.stocksnap.io/img-thumbs/960w/cosmeticoil-essentialoil_W3LQTILJNT.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/essentialoil-cosmeticoil_YWGBUF1QKI.jpg',
  ],
  'tires': [
    'https://cdn.stocksnap.io/img-thumbs/960w/backpack-bag_7VXPY1OCJK.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/tire-thread_MUVDMYQQXF.jpg',
  ],
  'batteries': [
    'https://cdn.stocksnap.io/img-thumbs/960w/powerbank-battery_LPUWSQBPGV.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/powerbank-battery_LPUWSQBPGV.jpg',
  ],
  'car-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/makeup-products_I8SLDUOMYC.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/camp-gear_RFPDJILDIV.jpg',
  ],
  'hand-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/tools-hammer_F8WTEN2NJ4.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/things-items_7QLS6OXUNH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/construction-tools_QQVT4TRECF.jpg',
  ],
  'power-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/craftsman-drill_L8IBQZYEAL.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/macro-drill_Z39ZXFULBC.jpg',
  ],
  'tools-hardware': [
    'https://cdn.stocksnap.io/img-thumbs/960w/wrench-sockets_M07SV6AMBD.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/colourrust-rust_FJ27FU6IAQ.jpg',
  ],
  'paint': [
    'https://cdn.stocksnap.io/img-thumbs/960w/colorful-can_CW8C3IZEXH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/abstract-painted_O2UV4BLNFD.jpg',
  ],
  'plumbing-electrical': [
    'https://cdn.stocksnap.io/img-thumbs/960w/sink-faucet_XVEZZZGCXA.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/drainage-pipes_J7GDUQ3PHC.jpg',
  ],
  'safety': [
    'https://cdn.stocksnap.io/img-thumbs/960w/white-wall_FN8S4U8PG3.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/people-woman_4G66BJQRPN.jpg',
  ],
  'bedding': [
    'https://cdn.stocksnap.io/img-thumbs/960w/bed-bedroom_NNZ04PGNFD.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bed-bedroom_U8QOG5XQA4.jpg',
  ],
  'sofas': [
    'https://cdn.stocksnap.io/img-thumbs/960w/happy-couple_SSKEPZEOLO.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/senior-couple_1W41ZHVG9W.jpg',
  ],
  'bedroom': [
    'https://cdn.stocksnap.io/img-thumbs/960w/bed-bedroom_NNZ04PGNFD.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/couple-bedroom_WMAJV4GSRB.jpg',
  ],
  'office-chairs': [
    'https://cdn.stocksnap.io/img-thumbs/960w/computer-keyboard_VP98M357OV.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/man-reading_M69PU1MIFU.jpg',
  ],
  'tables': [
    'https://cdn.stocksnap.io/img-thumbs/960w/steaming-hot_0WYTHJ2XNH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/camera-coffee_AZHKTP6YDW.jpg',
  ],
  'curtains': [
    'https://cdn.stocksnap.io/img-thumbs/960w/window-curtains_06OAHLI7B4.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/house-home_6M49G7YDLK.jpg',
  ],
  'medical-supplies': [
    'https://cdn.stocksnap.io/img-thumbs/960w/male-doctor_XTPQ1UMFH1.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/health-care_QQ2YJGJJXJ.jpg',
  ],
  'first-aid': [
    'https://cdn.stocksnap.io/img-thumbs/960w/white-plaster_V1SCOCHDK7.jpg',
  ],
  'health-devices': [
    'https://cdn.stocksnap.io/img-thumbs/960w/industrial-gauges_XHDBGCLTZB.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/pressure-gauge_QEODLEPYUO.jpg',
  ],
  'oral-care': [
    'https://cdn.stocksnap.io/img-thumbs/960w/toothbrush-toothpaste_IGGCN0W9BJ.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/toothbrush-toothpaste_UD9953XS1H.jpg',
  ],
  'cat-food': [
    'https://cdn.stocksnap.io/img-thumbs/960w/couch-cat_7W8LJCJKZU.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/bird-feeder_7VDQT6JXKD.jpg',
  ],
  'pet-toys': [
    'https://cdn.stocksnap.io/img-thumbs/960w/pet-puppy_QM1MWHTVZM.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/dog-pet_JVSG0V22X6.jpg',
  ],
  'pet-care': [
    'https://cdn.stocksnap.io/img-thumbs/960w/animal-dog_ZO5GDP2QY1.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/cat-grooming_7BXCZNT5JF.jpg',
  ],
  'plants': [
    'https://cdn.stocksnap.io/img-thumbs/960w/minimal-office_CZWGWFXJYB.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/green-window_HYEGYZNLA6.jpg',
  ],
  'planters': [
    'https://cdn.stocksnap.io/img-thumbs/960w/write-desk_JMVRBGMXZY.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/flower-pot_MDXQNZYYMM.jpg',
  ],
  'garden-tools': [
    'https://cdn.stocksnap.io/img-thumbs/960w/vegetable-garden_LGNABNUOFF.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/girl-water_KDN0H1CYDC.jpg',
  ],
  'grills': [
    'https://cdn.stocksnap.io/img-thumbs/960w/barbecue-peppers_0B3MOGNELH.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/kabob-skewers_LVXXHV4D98.jpg',
  ],
  'outdoor-supplies': [
    'https://cdn.stocksnap.io/img-thumbs/960w/patio-furniture_ZIU3AC46X4.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/balcony-apartment_UM8CIPCXHR.jpg',
  ],
  'dog-food': [
    'https://cdn.stocksnap.io/img-thumbs/960w/fruit-bowl_4MUZH41WMD.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/oranges-bowl_ABLDRXVOQC.jpg',
  ],
  'pet-supplies': [
    'https://cdn.stocksnap.io/img-thumbs/960w/dog-pet_68AC4CCD85.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/dog-pet_0FF28AA12D.jpg',
  ],
  'vitamins': [
    'https://cdn.stocksnap.io/img-thumbs/960w/tablets-pills_LT8Q65T7MA.jpg',
    'https://cdn.stocksnap.io/img-thumbs/960w/pills-medicine_LKM1T38B6S.jpg',
  ],
};

export const PRODUCTS = [
  // ---- إلكترونيات
  ['mobiles', 'phone-5g-128', 'MOB-5G128', 'موبايل 5G بذاكرة 128 جيجا', '5G phone 128GB',
    'شاشة 6.6 بوصة وكاميرا 50 ميجابكسل وبطارية 5000 مللي أمبير.', 1299900, 1499900, 14, 0],
  ['mobiles', 'tablet-10-wifi', 'TAB-10W', 'تابلت 10 بوصة واي فاي', '10-inch tablet',
    'شاشة 10 بوصة مناسبة للقراءة والمشاهدة، وذاكرة 64 جيجا مع منفذ كارت.', 749900, null, 9, 1],
  ['laptops', 'laptop-i5-16', 'LAP-I5-16', 'لابتوب كور i5 بذاكرة 16 جيجا', 'Core i5 laptop 16GB',
    'معالج i5 وذاكرة 16 جيجا وقرص SSD 512، شاشة 15.6 بوصة للعمل والدراسة.', 2649900, 2999900, 7, 0],
  ['laptops', 'laptop-14-office', 'LAP-14-OFF', 'لابتوب 14 بوصة للأعمال', '14-inch business laptop',
    'خفيف الوزن ببطارية تكفي يوم عمل كامل، ومفصلات معدنية.', 1999900, null, 6, 1],
  ['headphones', 'headphones-wireless', 'HP-WL', 'سماعة لاسلكية فوق الأذن', 'Wireless over-ear headphones',
    'بلوتوث بعزل للضجيج وبطارية 30 ساعة ووسائد مريحة للاستخدام الطويل.', 189900, 249900, 18, 0],
  ['headphones', 'earbuds-true', 'EB-TRUE', 'إيربودز لاسلكية بصندوق شحن', 'True wireless earbuds',
    'صوت واضح للمكالمات، وصندوق شحن صغير يكفي ثلاث شحنات.', 89900, null, 26, 1],
  ['tv-screens', 'tv-43-4k', 'TV-43-4K', 'تليفزيون 43 بوصة 4K', '43-inch 4K TV',
    'دقة 4K ومنفذين HDMI، وريموت ذكي بتطبيقات المشاهدة.', 1499900, 1799900, 8, 0],
  ['tv-screens', 'monitor-24-ips', 'MON-24-IPS', 'شاشة 24 بوصة IPS', '24-inch IPS monitor',
    'لوحة IPS بزوايا مشاهدة واسعة ومعدل تحديث 75 هرتز، منفذ HDMI وVGA.', 649900, null, 11, 1],
  ['smartwatches', 'smartwatch-amoled', 'SW-AMOLED', 'ساعة ذكية بشاشة أموليد', 'AMOLED smartwatch',
    'قياس نبض ومعدل نوم وإشعارات الموبايل، ومقاومة للماء.', 259900, 319900, 15, 0],
  ['smartwatches', 'smartwatch-sport', 'SW-SPORT', 'ساعة ذكية رياضية', 'Sports smartwatch',
    'أكثر من 20 وضع تمرين وحساب للسعرات، وبطارية تدوم أسبوعاً.', 189900, null, 21, 1],
  ['cameras', 'camera-dslr', 'CAM-DSLR', 'كاميرا DSLR بعدسة 18-55', 'DSLR camera 18-55mm',
    'مستشعر 24 ميجابكسل وعدسة كيت، مناسبة للتصوير الاحترافي والمبتدئين.', 3499900, 3999900, 4, 0],
  ['cameras', 'camera-compact', 'CAM-CMP', 'كاميرا كومباكت للتصوير اليومي', 'Compact camera',
    'صغيرة الحجم بزوم بصري 10x وتصوير فيديو Full HD.', 1299900, null, 6, 1],
  ['cables-chargers', 'cable-usbc-2m', 'CBL-C-2M', 'كيبل USB-C ٢ متر', 'USB-C cable 2m',
    'شحن سريع 60 واط ونقل بيانات، بغطاء مجدول يتحمل الاستخدام اليومي.', 24900, 34900, 60, 0],
  ['cables-chargers', 'charger-65w', 'CHG-65W', 'شاحن سريع 65 واط بمنفذين', '65W dual-port charger',
    'يشحن اللابتوب والموبايل في نفس الوقت، بحماية من التسخين.', 89900, null, 34, 1],
  ['audio', 'speaker-bt', 'SPK-BT', 'مكبر صوت بلوتوث مقاوم للرشاش', 'Bluetooth speaker',
    'صوت قوي بحجم صغير، وبطارية 12 ساعة ومقاومة للماء.', 129900, 159900, 19, 0],
  ['audio', 'soundbar-tv', 'SND-BAR', 'ساوند بار للتليفزيون', 'TV soundbar',
    'صوت نقي للحوارات والأفلام، وتوصيل بالبلوتوث والكابل الضوئي.', 219900, null, 12, 1],
  ['mobile-accessories', 'case-silicone', 'CASE-SIL', 'جراب سيليكون موبايل', 'Silicone phone case',
    'حماية من الصدمات بلمسة ناعمة، وفتحات دقيقة للكاميرا والأزرار.', 19900, null, 80, 0],
  ['mobile-accessories', 'glass-screen', 'GLS-SCR', 'شاشة حماية زجاج مقوى', 'Tempered glass screen protector',
    'زجاج 9H مقاوم للخدش، وتركيب سهل بدون فقاعات.', 9900, 14900, 120, 1],

  // ---- أزياء
  ['women', 'dress-summer', 'W-DRS-SUM', 'فستان صيفي قطن', 'Cotton summer dress',
    'قماش قطن خفيف بقصة واسعة، مناسب للنهار والمناسبات الصغيرة.', 89900, 119900, 22, 0],
  ['women', 'blouse-linen', 'W-BLS-LIN', 'بلوزة كتان بأكمام قصيرة', 'Linen short-sleeve blouse',
    'كتان طبيعي يتهوى في الحر، وأزرار أمامية بلمسة كلاسيكية.', 54900, null, 18, 1],
  ['men', 'shirt-cotton', 'M-SHT-COT', 'قميص قطن كلاسيكي', 'Classic cotton shirt',
    'قطن 100% بقصة مستقيمة، يناسب العمل والخروج اليومي.', 69900, 89900, 24, 0],
  ['men', 'tshirt-polo', 'M-TSH-POLO', 'تي شيرت بولو', 'Polo t-shirt',
    'قطن بيما بياقة بولو، ثابت اللون بعد الغسيل المتكرر.', 44900, null, 30, 1],
  ['kids-clothing', 'kids-set-2pcs', 'K-SET-2', 'طقم أطفال قطعتين', 'Kids two-piece set',
    'تي شيرت وشورت قطن مريح، بألوان ثابتة ومقاسات من سنة لثماني سنوات.', 39900, 49900, 26, 0],
  ['kids-clothing', 'kids-jacket', 'K-JKT', 'جاكيت أطفال خفيف', 'Kids light jacket',
    'خفيف ضد الهوا، بسحاب كامل وجيوب أمامية.', 49900, null, 20, 1],
  ['shoes', 'shoes-leather', 'SH-LTH', 'حذاء جلد طبيعي', 'Leather shoes',
    'جلد طبيعي بنعل مرن، مناسب للعمل والمناسبات.', 149900, 189900, 14, 0],
  ['shoes', 'heels-block', 'SH-HEEL', 'حذاء نسائي بكعب عريض', 'Block heel shoes',
    'كعب عريض ثابت مريح لساعات طويلة، وجلد صناعي ناعم.', 99900, null, 16, 1],
  ['bags', 'handbag-leather', 'BG-LTH', 'شنطة يد جلد', 'Leather handbag',
    'شنطة بحجم عملي وحزام كتف قابل للفصل، وبطانة بجيوب.', 179900, 219900, 10, 0],
  ['bags', 'tote-canvas', 'BG-TOTE', 'شنطة كتف كانفاس', 'Canvas tote bag',
    'كانفاس سميك يتسع للابتوب والأوراق، ومقابض مقواة.', 69900, null, 18, 1],
  ['watches', 'watch-leather', 'WT-LTH', 'ساعة كلاسيك بحزام جلد', 'Classic leather watch',
    'مينا بسيطة وحركة كوارتز، وحزام جلد طبيعي بلون بني.', 129900, 159900, 12, 0],
  ['watches', 'watch-steel', 'WT-STL', 'ساعة ستانلس ستيل', 'Stainless steel watch',
    'جسم ستانلس مقاوم للصدأ ومقاومة للماء حتى 30 متر.', 189900, null, 9, 1],
  ['sunglasses', 'sunglasses-polarized', 'SG-POL', 'نظارة شمسية عدسة مستقطبة', 'Polarized sunglasses',
    'عدسة مستقطبة تخفف الوهج، وإطار خفيف مرن.', 74900, 94900, 20, 0],
  ['sunglasses', 'sunglasses-classic', 'SG-CLS', 'نظارة شمسية كلاسيك', 'Classic sunglasses',
    'إطار أسيتات بحماية UV400، مع كيس وعلبة.', 49900, null, 25, 1],
  ['fashion-accessories', 'ring-set', 'AC-RING', 'طقم خواتم', 'Ring set',
    'ثلاث خواتم ستانلس بطلاء ذهبي لا يتغير لونه بسرعة.', 34900, null, 22, 0],
  ['fashion-accessories', 'earrings-silver', 'AC-EAR', 'حلق فضة', 'Silver earrings',
    'فضة عيار 925 خفيفة على الأذن، مناسبة للاستخدام اليومي.', 44900, 59900, 18, 1],

  // ---- المنزل والمطبخ
  ['appliances', 'kettle-electric', 'AP-KTL', 'غلاية كهربائية 1.7 لتر', 'Electric kettle 1.7L',
    'غلي سريع بجسم ستانلس ستيل وإطفاء تلقائي عند الغليان.', 79900, 99900, 17, 0],
  ['appliances', 'oven-45l', 'AP-OVN', 'فرن كهربائي 45 لتر', '45L electric oven',
    'شواية وثلاث درجات حرارة، ورفين قابلين للفك والغسل.', 349900, null, 7, 1],
  ['kitchen-tools', 'utensil-set', 'KT-UTN', 'طقم أدوات مطبخ ستانلس', 'Stainless utensil set',
    'ست قطع من الملعقة والمصفاة والمقلب، بمقابض لا تسخن.', 44900, 59900, 23, 0],
  ['kitchen-tools', 'board-bamboo', 'KT-BRD', 'لوح تقطيع خشب بامبو', 'Bamboo cutting board',
    'بامبو مضغوط لا يمتص الروائح، بمقاس يناسب المطبخ الصغير.', 29900, null, 28, 1],
  ['decor', 'vase-ceramic', 'DC-VAS', 'فازة سيراميك', 'Ceramic vase',
    'سيراميك مطلي يدوياً، مناسبة للزهور الطبيعية والصناعية.', 34900, null, 20, 0],
  ['decor', 'lantern-metal', 'DC-LTN', 'فانوس معدني للديكور', 'Metal lantern',
    'فانوس بإضاءة شمعة أو لمبة صغيرة، يعطي ضوءاً دافئاً.', 39900, 49900, 16, 1],
  ['storage', 'storage-boxes-3', 'ST-BOX3', 'طقم صناديق تخزين 3 قطع', 'Storage box set of 3',
    'ثلاثة مقاسات بأغطية محكمة، تتكدس فوق بعضها لتوفير المساحة.', 49900, 64900, 21, 0],
  ['storage', 'shelf-unit', 'ST-SHLF', 'وحدة أرفف تخزين', 'Storage shelf unit',
    'أربعة أرفف معدنية تتحمل حتى 30 كجم للرف الواحد.', 89900, null, 13, 1],
  ['lighting', 'pendant-lamp', 'LT-PND', 'نجفة معلقة', 'Pendant lamp',
    'إضاءة معلقة بمقاس مناسب لطاولة السفرة أو المطبخ.', 129900, 159900, 11, 0],
  ['lighting', 'table-lamp', 'LT-TBL', 'أباجورة مكتب', 'Table lamp',
    'ضوء أبيض دافئ للقراءة والعمل، بمفتاح لمس.', 54900, null, 19, 1],
  ['coffee-drinks', 'coffee-ground-250', 'CF-GRD', 'قهوة محمصة ومطحونة 250 جم', 'Ground coffee 250g',
    'تحميص متوسط بدرجة إسبريسو، وتغليف محكم يحفظ الرائحة.', 19900, 24900, 40, 0],
  ['coffee-drinks', 'moka-pot-6', 'CF-MOKA', 'مكنة قهوة موكا 6 أكواب', 'Moka pot 6 cups',
    'ألومنيوم للاستخدام على البوتاجاز، بتصميم إيطالي كلاسيكي.', 45900, null, 17, 1],

  // ---- الجمال والعناية
  ['perfumes', 'perfume-oud-50', 'PF-OUD', 'برفان عود 50 مل', 'Oud perfume 50ml',
    'مزيج عود ومسك بثبات طويل، مناسب للمساء والمناسبات.', 89900, 109900, 15, 0],
  ['perfumes', 'perfume-fresh-100', 'PF-FRSH', 'برفان منعش 100 مل', 'Fresh perfume 100ml',
    'حمضيات خفيفة تناسب النهار والصيف، برشاش دقيق.', 64900, null, 18, 1],
  ['makeup', 'palette-eyeshadow', 'MK-PAL', 'باليت ظلال عيون', 'Eyeshadow palette',
    'اثنا عشر لوناً بين المطفي واللامع، بتركيبة ثابتة لا تتكسر.', 54900, 69900, 20, 0],
  ['makeup', 'lipstick-matte', 'MK-LIP', 'أحمر شفاه مطفي', 'Matte lipstick',
    'لون مطفي ثابت لساعات، بتركيبة مرطبة لا تجفف الشفايف.', 24900, null, 35, 1],
  ['skincare', 'soap-natural', 'SK-SOAP', 'صابونة طبيعية للوجه', 'Natural face soap',
    'صابون بزيت الزيتون والجلسرين، لطيف على البشرة الحساسة.', 14900, null, 45, 0],
  ['skincare', 'cream-moist', 'SK-CRM', 'كريم ترطيب نهاري', 'Daily moisturiser',
    'ترطيب يدوم اليوم كله بتركيبة خفيفة لا تسد المسام.', 32900, 39900, 27, 1],
  ['haircare', 'hairdryer-2000', 'HC-DRY', 'سشوار شعر 2000 واط', 'Hair dryer 2000W',
    'حرارة قابلة للتعديل وملحق مركّز، بجسم خفيف لليد.', 79900, 99900, 16, 0],
  ['haircare', 'comb-set', 'HC-CMB', 'طقم أمشاط تصفيف', 'Comb set',
    'أمشاط ضد الشحن الكهربائي للشعر الناعم والمجعد.', 18900, null, 32, 1],
  ['bodycare', 'soap-bar-set', 'BC-SOAP', 'طقم صابون جسم 3 قطع', 'Soap bar set of 3',
    'صابون بزيت اللوز والشيا، يرطب ولا يترك إحساس الشد.', 17900, 22900, 38, 0],
  ['bodycare', 'lotion-body', 'BC-LOT', 'لوشن جسم مرطب', 'Body lotion',
    'لوشن سريع الامتصاص برائحة خفيفة، للاستخدام بعد الحمام.', 25900, null, 30, 1],
  ['beauty-tools', 'brush-set-6', 'BT-BRSH', 'طقم فرش مكياج 6 قطع', 'Makeup brush set of 6',
    'شعيرات صناعية ناعمة، مع حافظة صغيرة للسفر.', 39900, 49900, 24, 0],
  ['beauty-tools', 'makeup-mirror', 'BT-MIR', 'مرآة مكياج بإضاءة', 'Makeup mirror with light',
    'مرآة بإضاءة LED وحامل قابل للتعديل، وشحن USB.', 44900, null, 19, 1],

  // ---- سوبر ماركت
  ['groceries', 'olive-oil-1l', 'GR-OIL', 'زيت زيتون بكر ممتاز 1 لتر', 'Extra virgin olive oil 1L',
    'عصرة أولى على البارد، معبأ في زجاجة داكنة تحفظ النكهة.', 32900, 38900, 30, 0],
  ['groceries', 'rice-1kg', 'GR-RICE', 'أرز مصري 1 كجم', 'Egyptian rice 1kg',
    'حبة قصيرة تنضج بسرعة ولا تلتصق، مغسول وجاهز للطهي.', 8900, null, 60, 1],
  ['dairy', 'cheese-white-500', 'DY-CHS', 'جبنة بيضاء 500 جم', 'White cheese 500g',
    'جبنة بيضاء طازجة قليلة الملح، بتغليف محكم في المحلول.', 12900, 15900, 35, 0],
  ['dairy', 'butter-250', 'DY-BTR', 'زبدة طبيعية 250 جم', 'Natural butter 250g',
    'زبدة من قشدة طبيعية، برائحة كريمية وطعم غني.', 17900, null, 28, 1],
  ['drinks', 'juice-orange-1l', 'DR-ORG', 'عصير برتقال 1 لتر', 'Orange juice 1L',
    'عصير برتقال بدون سكر مضاف، بتعبئة كرتونية تحفظ الطعم.', 3900, null, 70, 0],
  ['drinks', 'water-6pack', 'DR-WTR', 'مياه معدنية 6 زجاجات', 'Mineral water 6-pack',
    'ست زجاجات 1.5 لتر، مياه طبيعية من مصدر جبلي.', 5400, 6900, 80, 1],
  ['frozen', 'frozen-veggies', 'FR-VEG', 'خضار مجمدة مشكلة 400 جم', 'Mixed frozen vegetables 400g',
    'بازلاء وجزر وذرة مجمدة سريعاً، جاهزة للطهي أو الشوربة.', 4900, null, 45, 0],
  ['frozen', 'ice-cream-1l', 'FR-ICE', 'آيس كريم فانيليا 1 لتر', 'Vanilla ice cream 1L',
    'آيس كريم بكريمة حقيقية، يُحفظ في الفريزر حتى الاستخدام.', 18900, 22900, 22, 1],
  ['cleaning', 'floor-cleaner', 'CL-FLR', 'منظف أرضيات 2 لتر', 'Floor cleaner 2L',
    'منظف باللافندر يزيل الدهون ويترك رائحة خفيفة.', 8900, 10900, 50, 0],
  ['cleaning', 'spray-surface', 'CL-SPR', 'سبراي تنظيف أسطح', 'Surface spray',
    'سبراي متعدد الاستخدامات للمطبخ والحمام، بلا مواد كاوية.', 6900, null, 55, 1],
  ['paper-goods', 'tissue-roll-6', 'PG-TIS', 'مناديل مطبخ 6 بكرات', 'Kitchen towels 6 rolls',
    'ورق سميك يمتص الماء، ومقاس يناسب الحامل العادي.', 7900, 9900, 48, 0],
  ['paper-goods', 'napkins-100', 'PG-NAP', 'مناديل سفرة 100 قطعة', 'Paper napkins 100',
    'مناديل بيضاء بطيتين، مناسبة للسفرة والاستخدام اليومي.', 3900, null, 60, 1],
];
