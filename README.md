# Multi-Vendor Marketplace — منصة تجارة إلكترونية متعددة البائعين

منصة زي أمازون: كل بائع مستقل، له منتجاته وطلباته ولوحة تحكمه، والعميل بيشتري من أكتر من بائع
في `Checkout` واحد. السوق: **مصر**. اللغات: **عربي وإنجليزي**. الدفع: **Cash on Delivery**.

> **حالة المشروع:** الـ backend بس دلوقتي.
> مفيش أي كود واجهة في الريبو عن قصد — هوية التصميم هتتحدد أول حاجة، وبعدين الواجهة تتبني عليها.

---

## 1. اللي موجود دلوقتي

| الجزء | الحالة |
| --- | --- |
| هيكل الـ monorepo (workspaces) | ✅ |
| إعدادات (`config`) بتتحقق من كل متغير بيئة وقت التشغيل | ✅ |
| `AppError` + أكواد أخطاء ثابتة + معالج أخطاء مركزي | ✅ |
| تحقق من المدخلات بـ `Zod` | ✅ |
| لوجز منظمة (pino) + `request id` لكل طلب | ✅ |
| اتصال MongoDB عبر Mongoose + رفض التشغيل بدون replica set | ✅ |
| `GET /health` | ✅ |
| اختبارات (Vitest + supertest + MongoDB في الذاكرة) | ✅ |
| `client/` (React) | ⏳ لسه |
| المنتجات، السلة، الطلبات، الفلوس | ⏳ لسه |

الخطة الكاملة للـ slices من S0 لـ S7 موجودة في الـ brief المعتمد، والريبو ده ماشي عليها بالترتيب.

---

## 2. المتطلبات

- **Node.js 22 LTS** أو أحدث (الريبو بيستخدم ES modules و`node --watch`).
- **MongoDB 7** شغال كـ **replica set** — التفاصيل تحت، وده مش اختياري.
- npm 10 أو أحدث.

### ليه الـ replica set إجباري؟

الـ `Checkout` بيعمل أكتر من كتابة في نفس اللحظة: يخصم مخزون من كذا منتج، وينشئ `Parent Order`
و`Seller Order` لكل بائع، و`Shipment` لكل واحد فيهم. لو أي خطوة فشلت والباقي نجح، تبقى عندك
طلبات بلا مخزون أو مخزون مخصوم بلا طلب.

MongoDB `transactions` هي اللي بتضمن إن العملية كلها تنجح كلها أو تفشل كلها، والـ transactions
**مش شغالة على standalone**. عشان كده السيرفر بيفحص عند التشغيل إذا كانت القاعدة replica set،
ولو مش كده **بيرفض يشتغل** برسالة واضحة — بدل ما يشتغل ويبيع آخر قطعة مرتين من غير ما تحس.

---

## 3. التشغيل خطوة بخطوة

```bash
# 1) نزّل الحزم
npm install

# 2) جهّز ملف الإعدادات
cd server
cp .env.example .env
#    بعدين عدّل .env: على الأقل MONGODB_URI و JWT_ACCESS_SECRET
#    توليد مفتاح عشوائي:  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3) شغّل MongoDB كـ replica set (مرة واحدة بس لكل جهاز)
mongod --dbpath ./data --replSet rs0
#    وفي تيرمنال تاني، مرة واحدة:
mongosh --eval "rs.initiate()"

# 4) شغّل السيرفر
npm run dev
```

البديل الأسهل للقاعدة: أي cluster على **Atlas** (حتى الـ M0 المجاني) replica set من الأول،
ومافيش أي إعداد إضافي.

للتأكد إن كل حاجة تمام:

```bash
curl http://localhost:4000/health
```

```json
{
  "data": {
    "status": "ok",
    "version": "0.1.0",
    "environment": "development",
    "uptimeSeconds": 3,
    "timestamp": "2026-12-07T00:00:00.000Z",
    "database": { "connected": true, "replicaSet": "rs0", "transactions": true }
  }
}
```

لو `transactions` طلعت `false`، يبقى القاعدة standalone والسيرفر كان المفروض يرفض يشتغل —
راجع القسم اللي فوق.

---

## 4. هيكل المشروع

```
.
├── package.json              # الـ monorepo (npm workspaces)
└── server/
    ├── package.json
    ├── .env.example          # كل متغير بيئة مطلوب، مشروح
    ├── eslint.config.js
    ├── vitest.config.js
    ├── scripts/              # سكربتات تشغيل (create-admin)
    ├── src/
    │   ├── server.js         # نقطة التشغيل: إعدادات ← قاعدة بيانات ← استماع ← إغلاق نظيف
    │   ├── app.js            # بناء تطبيق Express (بدون listen) — عشان الاختبارات
    │   ├── routes.js         # كل الـ modules بتتركب هنا
    │   ├── services.js       # بناء كل خدمة مع الاعتماديات بتاعتها
    │   ├── infrastructure/   # الحاجات اللي بتتكلم مع العالم الخارجي
    │   │   ├── config/       # قراءة + تحقق من متغيرات البيئة
    │   │   ├── database/     # اتصال Mongoose + فحص الـ replica set
    │   │   ├── logger/       # pino + لوجز الطلبات
    │   │   └── mail/         # إرسال الإيميل (smtp / console / memory)
    │   ├── shared/           # مشترك بين كل الـ modules
    │   │   ├── errors/       # AppError + أكواد الأخطاء
    │   │   ├── middleware/   # معالج الأخطاء، التحقق، rate limit، ownership، request id
    │   │   ├── utils/        # asyncHandler، شكل الرد، bcrypt
    │   │   └── constants/    # الأدوار
    │   └── modules/          # كل feature في مجلد واحد
    │       ├── health/
    │       └── ...
    └── tests/
        ├── global-setup.js   # replica set في الذاكرة مرة واحدة للرن كله
        ├── setup/            # متغيرات بيئة الاختبار + الاتصال + تفريغ القاعدة
        ├── helpers/          # بناء التطبيق، المستخدمين
        ├── unit/
        └── integration/
```

**القاعدة:** كل feature في `src/modules/<feature>/` ومعه `*.routes.js` و`*.controller.js`
و`*.service.js` و`*.model.js` و`*.validation.js`. الـ controller بيتكلم مع الـ service بس،
والـ service هي اللي بتلمس الموديل. أي حاجة مشتركة بين أكتر من module مكانها `src/shared/`.

---

## 5. التقنيات — وليه كل واحدة

### Node.js 22 LTS + ES modules

- **Node 22** هو الـ LTS الحالي: أقدم إصدار لسه بياخد تحديثات أمان، وفيه `node --watch`
  و`--env-file` و`fetch` مدمج، يعني مافيش داعي لـ `nodemon`.
- **ESM (`"type": "module"`)** مش CommonJS: هو المعيار الحالي لـ JavaScript، و`import`/`export`
  بيخلّي الاعتماديات واضحة من أول سطر، و`top-level await` متاح. الاستثناءات (`import` متأخر)
  بتبقى صريحة بدل ما تكون سلوك افتراضي في CommonJS.
- **npm workspaces**: الـ monorepo من غير أدوات زيادة (مافيش Nx ولا Turborepo). `client/` هيتضاف
  كـ workspace تاني لما يجي وقته، و`npm install` واحد هيكفي للاتنين.

### Express 5

- الإصدار الحالي المستقر، ومعالج الـ `async` بقى مدمج فيه (أي `throw` جوه handler بيوصل
  لمعالج الأخطاء من غير `try/catch`)، وده بيقلل الكود المتكرر.
- أي حاجة تانية (NestJS مثلاً) هتضيف طبقة تجريد كاملة فوق مشروع محتاج بس `routes` و`middlewares`.
  الـ brief اختار **Modular Monolith**، وExpress هو أنسب حاجة ليه بحجم مناسب.
- `asyncHandler` موجود مع ذلك: بيلف الـ handlers اللي بترجع promises، عشان السلوك يبقى واحد
  مهما كان إصدار Express، والـ controllers تفضل مقروءة.

### Mongoose + MongoDB

- الـ brief حدد MongoDB، والـ **document model** مناسب هنا: المنتج له `variants` بأشكال مختلفة،
  والطلب فيه عناصر من بائعين مختلفين — ده طبيعي في document واحدة، ومزعج في جداول علائقية.
- **Mongoose** بيدّي schema وvalidation و`populate` وhooks، وده اللي بيخلي الـ service طبقة
  منطق مش طبقة تحقق يدوي.
- **transactions** بتتطلب replica set (شوف القسم 2)، والسيرفر بيرفض يشتغل من غيرها.

### Zod

- التحقق من `body` و`query` و`params` بـ schema واحدة لكل endpoint، في مكان واحد، قبل ما أي
  كود يشوف البيانات.
- Zod بيطلّع النوع بعد التحقق (مع `z.infer`) وبيشيل أي حقل مش معرّف، فمافيش حقن حقول زيادة.
- نفس المكتبة بتتحقق من متغيرات البيئة، يعني أسلوب واحد في المشروع كله بدل مكتبتين.

### pino

- لوجز JSON منظمة (سريعة جدًا، مافيش تنسيق نصي في الإنتاج)، ومعاها `pino-pretty` في التطوير بس.
- كل طلب له `request id`، وده نفس الـ id اللي بيرجع في جسم أي خطأ، فتقدر تربط شكوى العميل
  بسطر اللوج بتاعها.
- الحقول الحساسة (authorization, cookie, password, token) بتتشال تلقائيًا قبل الكتابة.

### jsonwebtoken + bcryptjs

- **Access token** JWT قصير العمر (15 دقيقة افتراضيًا) — السيرفر مش محتاج يسأل القاعدة في كل طلب.
- **Refresh token** مش JWT: نص عشوائي بيتخزن **مشفّر بـ SHA-256** في القاعدة، وبيتبعت في
  cookie من نوع `httpOnly`. JWT للـ refresh معناه إنك مش هتعرف تلغيه قبل ما ينتهي.
- **bcryptjs**: نفس خوارزمية bcrypt المعتمدة، مكتوبة JavaScript خالص عشان مافيش أي compilation
  native وقت التثبيت (مشكلة حقيقية على Windows وعلى استضافات معينة). لو الحمل زاد بعدين،
  التبديل لـ `argon2` بيبقى في ملف واحد (`shared/utils/password.js`).

### express-rate-limit

- حماية الـ endpoints اللي بتخمّن أسرار (تسجيل الدخول، إنشاء حساب، إعادة تعيين كلمة المرور،
  والـ refresh). التخزين في الذاكرة دلوقتي — مناسب لسيرفر واحد.
- **Redis اتأجل عن قصد**: هو مطلوب بس لما يبقى عندك أكتر من نسخة من السيرفر (rate limit مشترك)
  أو queues أو كاش. التلاتة دول مش في المرحلة دي، وإضافته دلوقتي تعقيد بلا فايدة.
  لما تيجي أول حاجة محتاجاها (نسخة تانية من السيرفر)، هيتضاف في يوم واحد.

### helmet + cors + cookie-parser

- **helmet** بيحدد headers أمان قياسية (مافيش XSS من الـ sniffing، مافيش clickjacking…).
- **cors** مسموح بس للدومينات المكتوبة في `CORS_ORIGINS`، ومع `credentials: true` عشان الـ
  refresh cookie.
- **cookie-parser** لقراءة الـ refresh token من الكوكي.

### Vitest + supertest + mongodb-memory-server

- **Vitest** بيشتغل مع ESM من غير أي إعداد، وبيوازي الملفات، والـ API بتاعه (`describe/it/expect`)
  هو نفسه اللي الواجهة هتستخدمه — أسلوب واحد في المشروع.
- **supertest** بيكلم تطبيق Express مباشرة بدون ما يفتح بورت، يعني الاختبارات سريعة ومستقلة.
- **mongodb-memory-server** بيشغّل MongoDB حقيقية في الذاكرة **كـ replica set** لكل رن، فمفيش
  قاعدة بيانات تتلوث ولا بيانات تجريبية تتسرب، والـ transactions بتتاختبر فعلًا مش بتبقى mock.
- مافيش mocks للموديلات: الاختبارات بتضرب الكود الحقيقي على قاعدة حقيقية. الـ mock الوحيد
  هو الإيميل (بيتجمع في `outbox` عشان الاختبار يقرأ رابط إعادة التعيين).

### ESLint + Prettier

- ESLint بيقفل الأخطاء الحقيقية (`no-unused-vars`, `no-console` في كود السيرفر, `eqeqeq`).
- Prettier بيخلّص شكل الكود، فمافيش نقاش عن التنسيق في الـ review.

---

## 6. شكل الـ API

كل النجاح: `{ "data": ... }` (ومعاه `"meta"` لو فيه ترقيم).

كل خطأ: نفس الشكل، وكود ثابت تقدر تفرّع عليه في الواجهة:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "body.email", "message": "Invalid email" }]
  },
  "requestId": "0f2a..."
}
```

| الكود | الحالة | معناه |
| --- | --- | --- |
| `VALIDATION_ERROR` | 422 | المدخلات غلط (التفاصيل في `details`) |
| `UNAUTHENTICATED` | 401 | مفيش توكن أو التوكن مش صالح |
| `INVALID_CREDENTIALS` | 401 | الإيميل أو كلمة المرور غلط |
| `TOKEN_EXPIRED` | 401 | الـ access token انتهى |
| `INVALID_TOKEN` | 401 | الـ access token تالف |
| `INVALID_REFRESH_TOKEN` | 401 | الـ refresh token غلط |
| `REFRESH_TOKEN_EXPIRED` | 401 | الـ refresh token انتهى |
| `REFRESH_TOKEN_REUSED` | 401 | إعادة استخدام توكن مسروق — السلسلة كلها اتلغت |
| `FORBIDDEN` / `ROLE_FORBIDDEN` | 403 | مش مسموح لك |
| `NOT_RESOURCE_OWNER` | 403 | المورد ده مش بتاعك |
| `NOT_FOUND` / `ROUTE_NOT_FOUND` | 404 | مش موجود |
| `EMAIL_ALREADY_REGISTERED` / `DUPLICATE_KEY` | 409 | مستخدم بالفعل |
| `RATE_LIMITED` | 429 | محاولات كتير، استنى شوية |
| `INTERNAL_ERROR` | 500 | خطأ غير متوقع (التفاصيل في اللوج بس) |
| `DATABASE_UNAVAILABLE` | 503 | القاعدة مش متاحة |

`requestId` بيرجع في الـ header `x-request-id` كمان، ولو الواجهة بعتت `x-request-id` هو بيتحفظ.

---

## 7. الأوامر

من جذر الريبو:

```bash
npm run dev      # السيرفر مع --watch
npm start        # تشغيل عادي
npm test         # كل الاختبارات
npm run lint     # ESLint
npm run format   # Prettier
```

ومن `server/`:

```bash
npm test -- --watch                       # اختبارات في وضع المراقبة
npm test -- tests/integration/health.test.js
npm run create-admin -- --email admin@example.com --password "..."
```

---

## 8. الاختبارات

```bash
npm test
```

الرن بيعمل الآتي: يشغّل MongoDB في الذاكرة كـ replica set واحد، يوصّل الموديلات، وبعد كل اختبار
بيفرّغ كل الـ collections. عشان كده الترتيب مش مهم والاختبارات مستقلة.

| الملف | بيغطي إيه |
| --- | --- |
| `tests/unit/config.test.js` | رفض التشغيل على إعدادات ناقصة، القيم الافتراضية، متطلبات production |
| `tests/unit/errors.test.js` | تحويل كل نوع خطأ لشكل واحد، وإخفاء تفاصيل الأخطاء غير المتوقعة |
| `tests/unit/ownership.test.js` | `isOwner` / `assertOwnership` / `requireOwnership` |
| `tests/integration/health.test.js` | `/health` مع وبدون transactions |

---

## 9. قرارات متعمدة (مش نسيان)

1. **السيرفر بيرفض يشتغل بدون replica set** — إلا لو حطيت `MONGODB_ALLOW_STANDALONE=true`
   بنفسك. الافتراضي الآمن هو إنه يقف ويقول السبب.
2. **`admin` مبيتسجلش من الـ API** — بيتعمل بسكربت `create-admin`. الحساب اللي بيشوف كل حاجة
   مش المفروض حد يقدر يعمله بنفسه.
3. **مافيش Redis** — مش محتاجينه قبل أول نسخة تانية من السيرفر أو أول queue.
4. **مافيش Cloudinary** — بيتضاف مع رفع صور المنتجات (S3).
5. **مافيش Swagger دلوقتي** — الـ API لسه بيتشكل؛ التوثيق بيتكتب لما الـ endpoints تقف.
6. **اللوجز بالإنجليزي، لكن رسائل الأخطاء اللي بتوصل للمستخدم** بتتبني في الواجهة من الـ `code`
   مش من الـ `message`، فمافيش مشكلة ترجمة في الـ API.

---

## 10. اللي مش موجود عن قصد

- أي كود واجهة (React / Tailwind / أي component). الهوية البصرية الأول.
- الدفع الإلكتروني، الاسترجاع، الكوبونات، التقييمات، الإشعارات، التقارير — كلها Phase 2/3 في الـ brief.
- أي تكامل مع شركات الشحن (المرحلة الأولى يدوي).
