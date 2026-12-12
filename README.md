# Multi-Vendor Marketplace — منصة تجارة إلكترونية متعددة البائعين

منصة زي أمازون: كل بائع مستقل، له منتجاته وطلباته ولوحة تحكمه، والعميل بيشتري من أكتر من بائع
في `Checkout` واحد. السوق: **مصر**. اللغات: **عربي وإنجليزي**. الدفع: **Cash on Delivery**.

> **حالة المشروع:** الـ backend شغال لآخر Phase 1، وفيه واجهة متجر في `client/`
> (React + Vite + Tailwind + shadcn/ui). الواجهة دلوقتي صفحة رئيسية واحدة بتقرأ الكتالوج العام
> من الـ API؛ السلة والدفع ولوحة البائع لسه في الـ API بس.

---

## 1. اللي موجود دلوقتي

| الجزء                                                                     | الحالة           |
| ------------------------------------------------------------------------- | ---------------- |
| هيكل الـ monorepo (workspaces)                                            | ✅               |
| إعدادات (`config`) بتتحقق من كل متغير بيئة وقت التشغيل                    | ✅               |
| `AppError` + أكواد أخطاء ثابتة + معالج أخطاء مركزي                        | ✅               |
| تحقق من المدخلات بـ `Zod`                                                 | ✅               |
| لوجز منظمة (pino) + `request id` لكل طلب                                  | ✅               |
| اتصال MongoDB عبر Mongoose + رفض التشغيل بدون replica set                 | ✅               |
| `GET /health`                                                             | ✅               |
| المستخدمين والأدوار (`customer` / `seller` / `admin`)                     | ✅               |
| الدخول بجوجل (تحقق ID token + ربط الحساب)                                 | ✅               |
| تسجيل، دخول، خروج، `refresh` بدوران، إعادة تعيين كلمة المرور، تغييرها     | ✅               |
| `requireAuth` و`requireRole` وفحص الملكية (ownership)                     | ✅               |
| صلاحيات صريحة على مسارات الأدمن (`requirePermission`)                                   | ✅               |
| توثيق الـ API بـ OpenAPI 3.1 مولّد من الـ routes نفسها + Swagger UI                       | ✅               |
| Rate limiting على مسارات المصادقة                                         | ✅               |
| تأكيد الإيميل (رابط بالتوكن، صالح 24 ساعة)                                | ✅               |
| ملف البائع + المتجر + موافقة الأدمن على البيع                             | ✅               |
| `auditLogs` append-only لكل قرار أدمن                                     | ✅               |
| تشفير رقم حساب التحصيل (AES-256-GCM) وإخفاؤه عن البائع                    | ✅               |
| شجرة تصنيفات (٣ مستويات) + كتالوج عام                                     | ✅               |
| منتجات و variants و SKU فريد لكل متجر                                     | ✅               |
| نشر بعد قواعد واضحة + إخفاء أدمن بسبب وسجل تدقيق                          | ✅               |
| `inventoryMovements` append-only لكل تغيير مخزون                          | ✅               |
| توقيع رفع الصور على Cloudinary (اختياري عند التشغيل)                      | ✅               |
| اختبارات (Vitest + supertest + MongoDB في الذاكرة)                        | ✅               |
| سلة بمراجع بس (بلا أسعار مخزنة) + إعادة تحقق من السعر والمخزون            | ✅               |
| عناوين العملاء (٢٧ محافظة، موبايل مصري بشكل واحد)                         | ✅               |
| `Checkout` في transaction واحدة + `Idempotency Key` إجباري                | ✅               |
| رقم تواصل إجباري للكورير على الطلب + إيميل الطلب من الحساب مش من الـ body | ✅               |
| `Parent Order` + `Seller Order` لكل بائع + `Shipment` لكل واحد            | ✅               |
| آلة حالة الطلب لكل دور + سجل كل انتقال + حالة `Parent` محسوبة             | ✅               |
| دورة COD: تأكيد ← تجهيز ← شحن بـ tracking ← تسليم وتحصيل                  | ✅               |
| خصم المخزون atomically، وإرجاعه عند الإلغاء والاسترجاع                    | ✅               |
| نسبة عمولة لكل بائع بتاريخ سريان، ومحفوظة على الطلب وقت الـ Checkout      | ✅               |
| `ledgerEntries` بقيد مزدوج append-only، والتصحيح بقيد عكسي                | ✅               |
| سجل تحويل شركة الشحن للبائع، ومطابقة الأدمن أو فتح نزاع                   | ✅               |
| تتبع الشحنة (`shipmentEvents` append-only) وحالة الشحنة عند شركة الشحن    | ✅               |
| الاسترجاع والرد بقيدين عكسيين (الفلوس والعمولة) بعد إثبات الأدمن          | ✅               |
| سداد العمولة بتحويل منفصل تسجله الإدارة                                   | ✅               |
| مطابقة الفترة للإدارة (محسوبة من القيود نفسها، بدون أي كتابة)             | ✅               |
| قائمة شركات الشحن عند البائع + رابط تتبع مبني من نمط الرابط               | ✅               |
| تقييم الطلب (نجوم + تعليق) — واحد لكل طلب، بعد التسليم بس                 | ✅               |
| إشعارات حالة الطلب والشحنة (جرس في الهيدر + إيميل)                        | ✅               |
| «رأيك في دكان» — فورم ملاحظات في الفوتر                                   | ✅               |
| `client/` (React + Vite + Tailwind + shadcn/ui) — صفحة المتجر             | ✅               |
| صفحات الطلبات والتقييم والإشعارات ورأي العميل في الواجهة                  | ✅               |
| مستحقات البائع وأعمارها (لكل بائع وللإدارة)                               | ✅               |
| واجهة العميل: كتالوج، سلة من السيرفر، وشاشة checkout بتسعير لكل متجر      | ✅               |
| تحويلات آلية للفلوس (payouts)                                             | ⏳ مش في Phase 1 |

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

## 3. تشغيل المشروع على جهازك

الخطوات دي مكتوبة زي ما هي، وتشتغل على **ويندوز** (PowerShell أو CMD) وعلى ماك ولينكس.
مش محتاج Docker. الخطوات من 3.1 لـ 3.9 بتشغّل الـ API بس، والواجهة ليها خطوة واحدة زيادة في 3.10.

### 3.1 اللي لازم يكون متسطّب

| الحاجة  | النسخة                        | منين تجيبها                                                                  |
| ------- | ----------------------------- | ---------------------------------------------------------------------------- |
| Node.js | **22 LTS** أو أحدث            | [nodejs.org](https://nodejs.org) — الريبو بيستخدم ES modules و`node --watch` |
| npm     | **10** أو أحدث                | بييجي مع Node، مش محتاج تسطّب حاجة لوحده                                      |
| MongoDB | **7** شغال كـ **replica set** | إما Atlas (مجاني) أو `mongod` على جهازك — تحت اختار طريق واحد                |
| Git     | أي نسخة حديثة                 | [git-scm.com](https://git-scm.com)                                           |

اتأكد بالمرة من الأول:

```bash
node -v   # v22.x أو أحدث
npm -v    # 10.x أو أحدث
```

### 3.2 قاعدة البيانات — اختار طريق واحد

الـ `Checkout` بيعمل كذا كتابة في نفس اللحظة (مخزون + طلبات + شحنات)، فمحتاج **transactions**،
والـ transactions مش شغالة على MongoDB standalone. عشان كده القاعدة لازم تكون replica set.

**الطريق الأول (الأسهل، وخصوصًا على ويندوز): Atlas M0 المجاني**

1. اعمل حساب على [mongodb.com/atlas](https://www.mongodb.com/cloud/atlas/register) واعمل cluster **M0** (مجاني).
2. **Database Access** ← `Add New Database User` ← اسم مستخدم وباسورد (اتفقدهما، هتحتاجهما تحت).
3. **Network Access** ← `Add IP Address` ← `Allow access from anywhere` (`0.0.0.0/0`) — للتطوير بس.
4. **Clusters** ← `Connect` ← `Drivers` ← انسخ الـ connection string، وغيّر `<password>` باسمك،
   وحدد اسم القاعدة `marketplace`:

```text
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/marketplace?retryWrites=true&w=majority
```

مش محتاج أي إعداد تاني: أي cluster على Atlas replica set من الأول.

**الطريق التاني: MongoDB على جهازك**

```bash
# ماك / لينكس — مرة واحدة: فولدر للبيانات (برّه الريبو عشان git status يفضل نضيف)
mkdir -p ~/marketplace-data
mongod --dbpath ~/marketplace-data --replSet rs0

# ويندوز (PowerShell) — نفس الحاجة بمكان على C:
mkdir C:\marketplace-data
mongod --dbpath C:\marketplace-data --replSet rs0
```

سيب `mongod` شغال في التيرمنال ده.

وفي تيرمنال تاني، **مرة واحدة بس** في العمر:

```bash
mongosh --eval "rs.initiate()"
```

بعد كده كل مرة: `mongod --dbpath ~/marketplace-data --replSet rs0` وخلاص، والـ `MONGODB_URI` بيبقى:

```text
MONGODB_URI=mongodb://127.0.0.1:27017/marketplace?replicaSet=rs0
```

> فيه متغير اسمه `MONGODB_ALLOW_STANDALONE` بيسمح للسيرفر يشتغل على standalone. **ما تستخدمهوش**:
> معناه إن الـ checkout ممكن يبيع آخر قطعة مرتين لو حصل خطأ في النص.

### 3.3 نزّل الحزم وملف الإعدادات

```bash
git clone https://github.com/bassamhassan-dev/.-E-commerce-Marketplace-.git
cd .-E-commerce-Marketplace-

npm install            # من جذر الريبو، مش من جوه server/ — بيسطّب server و client مع بعض

cd server
cp .env.example .env   # على ويندوز:  copy .env.example .env
```

### 3.4 المتغيرات: ٣ بس لازم تملاهم

افتح `server/.env` واملأ دول. الباقي كله ليه قيمة افتراضية شغالة.

| المتغير                 | القيمة اللي تحطها              | منين تجيبها                                                                           |
| ----------------------- | ------------------------------ | ------------------------------------------------------------------------------------- |
| `MONGODB_URI`           | الـ connection string من 3.2   | Atlas، أو الـ `mongod` اللي على جهازك                                                 |
| `JWT_ACCESS_SECRET`     | سلسلة عشوائية ٣٢ حرف على الأقل | شغّل: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `PAYOUT_ENCRYPTION_KEY` | ٦٤ حرف hex                     | شغّل: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`    |

`PAYOUT_ENCRYPTION_KEY` ده اللي بيشفّر أرقام حسابات التحصيل بتاعة البائعين (AES-256-GCM)،
والسيرفر بيرفض يشتغل من غيره. **لو غيّرته بعد ما يبقى فيه بيانات، الأرقام القديمة مش هتتقرأ.**

الباقي، وده الافتراضي اللي شغال من غير ما تلمسه:

| المتغير                                                               | الافتراضي                              | يعني إيه                                                                            |
| --------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------- |
| `NODE_ENV`                                                            | `development`                          | بيئة التشغيل                                                                        |
| `PORT`                                                                | `4000`                                 | بورت السيرفر                                                                        |
| `API_PREFIX`                                                          | `/api/v1`                              | بادئة كل الـ endpoints                                                              |
| `MONGODB_ALLOW_STANDALONE`                                            | `false`                                | سيبه `false` (شوف التحذير فوق)                                                      |
| `JWT_ACCESS_TTL`                                                      | `15m`                                  | عمر الـ access token                                                                |
| `REFRESH_TOKEN_TTL_DAYS`                                              | `30`                                   | عمر الـ refresh token بالأيام                                                       |
| `PASSWORD_RESET_TTL_MINUTES`                                          | `30`                                   | صلاحية رابط إعادة تعيين كلمة المرور                                                 |
| `BCRYPT_ROUNDS`                                                       | `12`                                   | تكلفة تشفير كلمة المرور                                                             |
| `COOKIE_DOMAIN`                                                       | فاضي                                   | محليًا سيبه فاضي                                                                     |
| `COOKIE_SECURE`                                                       | فاضي                                   | فاضي = `false` في التطوير و`true` في production                                     |
| `CORS_ORIGINS`                                                        | `http://localhost:5173`                | الدومينات المسموح لها تكلم الـ API (مفصولة بفاصلة)                                  |
| `CLIENT_URL`                                                          | `http://localhost:5173`                | رابط الواجهة، بيتحط جوه روابط الإيميل                                               |
| `TRUST_PROXY`                                                         | `1`                                    | عدد الـ proxies قبل السيرفر                                                         |
| `RATE_LIMIT_ENABLED`                                                  | فاضي = مفعّل                            | بيتقفل أوتوماتيك في الاختبارات                                                      |
| `RATE_LIMIT_WINDOW_MINUTES`                                           | `15`                                   | نافذة الـ rate limit                                                                |
| `RATE_LIMIT_AUTH_MAX`                                                 | `10`                                   | أقصى محاولات على مسارات المصادقة في النافذة                                         |
| `RATE_LIMIT_REFRESH_MAX`                                              | `60`                                   | أقصى محاولات `refresh` في النافذة                                                   |
| `LOG_LEVEL`                                                           | `info`                                 | `silent` لو مش عايز لوجز                                                            |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | فاضية                                  | لو فاضية، روابط تأكيد الإيميل وإعادة تعيين كلمة المرور بتتطبع في اللوج بدل ما تتبعت |
| `MAIL_FROM`                                                           | `"Marketplace <no-reply@example.com>"` | اسم وعنوان المرسل                                                                   |
| `COMMISSION_DEFAULT_RATE_BPS`                                         | `500`                                  | العمولة الافتراضية = 5% (basis points، عدد صحيح)                                    |

### 3.5 املأ الداتابيز ببيانات تجريبية

```bash
# من جوه server/
npm run seed
```

بيكتب 15 حساب (13 بائع + أدمن + عميل)، و13 متجر، و13 تصنيف رئيسي (95 تصنيف في الشجرة)، و109 منتج منشور، وبيطبع الحسابات.
الصور صور مجانية بترخيص CC0 من StockSnap، بتتحمّل من رابط مباشر فمش محتاج Cloudinary.
آمن إنك تشغله أكتر من مرة: لو الأدمن موجود بيقف ويقول `Already seeded` من غير ما يغيّر حاجة.

| الحساب | الإيميل                | كلمة المرور     | بيعمل إيه                                                             |
| ------ | ---------------------- | --------------- | --------------------------------------------------------------------- |
| أدمن   | `admin@example.com`    | `Admin12345`    | كل حاجة: موافقة على البائعين، إدارة الطلبات، مطابقة التحصيل           |
| عميل   | `customer@example.com` | `Customer12345` | تصفح، سلة، عنوان، طلب                                                 |
| بائع   | `seller@example.com`   | `Seller12345`   | متجر `al-noor-electronics` (إلكترونيات)، بيشحن لكل ٢٧ محافظة، وعنده شركة شحن واحدة (Aramex) |
| ١٢ بائع تاني | `seller2@example.com` … `seller13@example.com` | `Seller12345` | كل واحد متجره وقسمه: أزياء، بيت ومطبخ، جمال، بقالة، رياضة، ألعاب، كتب، أطفال، سيارات، عدد، حيوانات، حديقة |

**إعادة الداتابيز للبيانات التجريبية:**

```bash
npm run seed:reset -- --yes
```

بيمسح كل حاجة بنتها التجربة، مش الكتالوج بس: الطلبات والشحنات والاسترجاع والمحادثات والقيود المالية
والجلسات والسلة والعناوين، بالترتيب من الابن للأب، وبعدها يشغّل الـ seed من جديد. من غير `--yes`
مابيمسحش حاجة أصلًا: بيطبع اللي هيتمسح ويقف. وبيرفض يشتغل لو `NODE_ENV=production`، أو لو فيه
حساب واحد مش `@example.com`. وفي الآخر بيتأكد إن كل صف بيشاور على صف موجود فعلًا، فمافيش سجلات
معلّقة بعد الإعادة.

### 3.6 شغّل السيرفر

```bash
# من جوه server/ (أو من جذر الريبو: npm run dev)
npm run dev
```

`node --watch` يعني أي تعديل في الكود بيعيد التشغيل لوحده. لما يشتغل هتلاقي:

```text
http://localhost:4000/api/v1
```

اتأكد إنه شغال وإن القاعدة transactions شغالة:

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

لو `transactions` طلعت `false`، القاعدة standalone — ارجع لـ 3.2.

### 3.7 أول طلبات تجربها

الكتالوج العام (مش محتاج تسجيل دخول):

```bash
curl http://localhost:4000/api/v1/products
```

متجر البائع اللي الـ seed عمله (فيه أسعار الشحن لكل محافظة وشركات الشحن):

```bash
curl http://localhost:4000/api/v1/stores/cairo-books
```

دخول بالعميل التجريبي، وخد الـ `accessToken` من الرد:

```bash
curl -X POST http://localhost:4000/api/v1/auth/login   -H "Content-Type: application/json"   -d "{\"email\":\"customer@example.com\",\"password\":\"Customer12345\"}"
```

وبعدين استخدم التوكن على أي مسار محمي (مثال: السلة):

```bash
curl http://localhost:4000/api/v1/cart   -H "Authorization: Bearer <accessToken>"
```

تسجيل حساب جديد بنفسك:

```bash
curl -X POST http://localhost:4000/api/v1/auth/register   -H "Content-Type: application/json"   -d "{\"name\":\"Test User\",\"email\":\"test@example.com\",\"password\":\"Test12345\"}"
```

> على PowerShell، `curl` بيتحوّل لـ `Invoke-WebRequest` والاقتباس بيتعب. استخدم `curl.exe`
> بدل `curl`، أو جرّب من Postman / Insomnia — نفس المسارات ونفس الهيدرز.

### 3.8 الاختبارات

```bash
# من جذر الريبو (أو من server/)
npm test
```

الاختبارات مش محتاجة `.env` ومش بتلمس الداتابيز بتاعتك: بتشغّل MongoDB في الذاكرة كـ replica set
مرة واحدة لكل run. أول مرة بس هتنزّل بايناري MongoDB (~١٠٠ ميجا)، فمحتاجة إنترنت وقتها.

```bash
npm run lint      # ESLint
npm run format    # Prettier
```

### 3.9 تعمل أدمن جديد (اختياري)

الأدمن مش بيتسجل من الـ API عن قصد. الطريقة الوحيدة:

```bash
# من جوه server/
npm run create-admin -- --email you@example.com --password "YourPassword123" --name "Your Name"
```

### 3.10 تشغيل الواجهة مع السيرفر

الواجهة تطبيق لوحده جوه `client/`، والسيرفر في `server/`. تشغّلهم في **تيرمنالين**،
وبالترتيب ده (الواجهة بتقرأ من الـ API، فالسيرفر الأول):

```bash
# تيرمنال ١ — من جذر الريبو: الـ API على ٤٠٠٠
npm run dev:server

# تيرمنال ٢ — من جذر الريبو: الواجهة على ٥١٧٣
npm run dev:client
```

افتح `http://localhost:5173`.

- أول مرة بس: `npm install` من جذر الريبو (بيسطّب الـ workspaces كلها، server و client).
- الواجهة بتقرأ عنوان الـ API من `client/.env` (`VITE_API_URL`)، والافتراضي `http://localhost:4000`
  وهو نفس اللي في `client/.env.example` — مش محتاج تعدل حاجة محليًا.
- لو الـ API واقف، الصفحة **مش بتقع**: الجريد بيرجع لبيانات تجريبية ويكتب جنب العنوان
  «بيانات تجريبية — الـ API مش متاح».
- الـ CORS في السيرفر مسموح له `http://localhost:5173` من الأول (`CORS_ORIGINS` في `server/.env.example`).

بناء نسخة الإنتاج للواجهة:

```bash
npm run build:client      # المخرجات في client/dist
```

---

## 4. هيكل المشروع

```
.
├── package.json              # الـ monorepo (npm workspaces)
├── server/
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
    │   │   ├── utils/        # asyncHandler، شكل الرد، bcrypt، آلة الحالة
    │   │   ├── money/        # المبلغ كـ value object (قروش صحيحة + EGP)
    │   │   ├── geo/          # الـ ٢٧ محافظة بالـ slug
    │   │   └── constants/    # الأدوار
    │   └── modules/          # كل feature في مجلد واحد
    │       ├── health/
    │       ├── auth/         # تسجيل، دخول، جلسات، تأكيد إيميل
    │       ├── user/         # الموديل والمسلسل
    │       ├── seller/       # طلب الانضمام، المتجر، آلات الحالة، مسارات الأدمن
    │       ├── category/     # شجرة التصنيفات (٣ مستويات، materialized path)
    │       ├── product/      # المنتجات والـ variants والصور وقواعد النشر
    │       ├── inventory/    # حركات المخزون (append-only)
    │       ├── address/      # عناوين العملاء (٢٧ محافظة)
    │       ├── cart/         # السلة: مراجع بس، بلا أسعار
    │       ├── order/        # الطلب الأب، طلبات البائعين، الشحنات، آلات الحالة، الـ checkout
    │       ├── ledger/       # العمولة، القيود المزدوجة، التحصيل والمطابقة
    │       ├── audit/        # سجل التدقيق (append-only)
    │       ├── review/       # تقييم الطلب: نجوم وتعليق، واحد لكل طلب
    │       ├── notification/ # إشعارات حالة الطلب والشحنة (في التطبيق + إيميل)
    │       ├── feedback/     # رأي العميل في دكان
    │       └── ...
    └── tests/
        ├── global-setup.js   # replica set في الذاكرة مرة واحدة للرن كله
        ├── setup/            # متغيرات بيئة الاختبار + الاتصال + تفريغ القاعدة
        ├── helpers/          # بناء التطبيق، المستخدمين
        ├── unit/
        └── integration/

└── client/                   # واجهة المتجر (React + Vite + Tailwind + shadcn/ui)
    ├── .env.example          # VITE_API_URL
    ├── public/               # الخطوط (Cairo + Archivo) وصور المنتجات
    └── src/                  # الصفحة الرئيسية، الكروت، السلة، الـ checkout، وصفحات الطلبات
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
- **npm workspaces**: الـ monorepo من غير أدوات زيادة (مافيش Nx ولا Turborepo). `client/` مضاف
  كـ workspace تاني، و`npm install` واحد من الجذر بيسطّب الاتنين.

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

### jose

الـ ID token بتاع جوجل موقّع بـ RS256 على مفاتيح بتتغير. `jose` بيقرا المفاتيح من
`googleapis.com/oauth2/v3/certs` ويعملها cache ويجددها لوحده، ويتحقق من التوقيع والـ issuer
والـ audience والصلاحية في نداء واحد. البديلين أسوأ: تحقق توقيع مكتوب بإيدينا (سهل يتكتب غلط)،
أو مكتبة جوجل الكاملة اللي بتسحب أكتر بكتير من اللي محتاجينه.

### express-rate-limit

- حماية الـ endpoints اللي بتخمّن أسرار (تسجيل الدخول، إنشاء حساب، إعادة تعيين كلمة المرور،
  والـ refresh). التخزين في الذاكرة دلوقتي — مناسب لسيرفر واحد.
- **Redis في المشروع، بس مش في العدّاد**: الكاش بيقرأ من Upstash (شوف قرار #6)، أما الـ limiter
  فمقاس في ذاكرة النسخة. العدّاد المشترك محتاج Redis لما يبقى فيه أكتر من نسخة من السيرفر،
  وساعتها الـ store بيتحول في سطر واحد.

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

| الكود                                                   | الحالة | معناه                                                |
| ------------------------------------------------------- | ------ | ---------------------------------------------------- |
| `VALIDATION_ERROR`                                      | 422    | المدخلات غلط (التفاصيل في `details`)                 |
| `UNAUTHENTICATED`                                       | 401    | مفيش توكن أو التوكن مش صالح                          |
| `INVALID_CREDENTIALS`                                   | 401    | الإيميل أو كلمة المرور غلط                           |
| `TOKEN_EXPIRED`                                         | 401    | الـ access token انتهى                               |
| `INVALID_TOKEN`                                         | 401    | الـ access token تالف                                |
| `INVALID_REFRESH_TOKEN`                                 | 401    | الـ refresh token غلط                                |
| `REFRESH_TOKEN_EXPIRED`                                 | 401    | الـ refresh token انتهى                              |
| `REFRESH_TOKEN_REUSED`                                  | 401    | إعادة استخدام توكن مسروق — السلسلة كلها اتلغت        |
| `FORBIDDEN` / `ROLE_FORBIDDEN`                          | 403    | مش مسموح لك                                          |
| `NOT_RESOURCE_OWNER`                                    | 403    | المورد ده مش بتاعك (في المسارات اللي بتعلن وجوده بس) |
| `NOT_FOUND` / `ROUTE_NOT_FOUND`                         | 404    | مش موجود                                             |
| `EMAIL_ALREADY_REGISTERED` / `DUPLICATE_KEY`            | 409    | مستخدم بالفعل                                        |
| `EMAIL_NOT_VERIFIED`                                    | 403    | لازم تأكيد الإيميل قبل الخطوة دي                     |
| `EMAIL_ALREADY_VERIFIED`                                | 409    | الإيميل متأكد بالفعل                                 |
| `EMAIL_VERIFICATION_INVALID`                            | 400    | رابط التأكيد غلط أو انتهى                            |
| `SELLER_APPLICATION_EXISTS`                             | 409    | عندك طلب انضمام بالفعل                               |
| `SELLER_NOT_APPROVED`                                   | 403    | حساب البائع لسه مااتوافقش عليه                       |
| `STORE_NOT_ACTIVE`                                      | 403    | المتجر مش شغال، البيع متوقف                          |
| `INVALID_STATE_TRANSITION`                              | 409    | التغيير ده مش مسموح من الحالة الحالية                |
| `CATEGORY_DEPTH_EXCEEDED` / `CATEGORY_MOVE_NOT_ALLOWED` | 409    | شجرة التصنيفات: أعمق من ٣ مستويات، أو نقل تحت نفسه   |
| `CATEGORY_HAS_CHILDREN` / `CATEGORY_HAS_PRODUCTS`       | 409    | التصنيف لسه فيه حاجة                                 |
| `PRODUCT_NOT_PUBLISHABLE`                               | 409    | المنتج مش مكتمل لنشره                                |
| `PRODUCT_LOCKED`                                        | 409    | الأدمن خفاه، فالبائع مش بيعدّل فيه                    |
| `SKU_TAKEN`                                             | 409    | الـ SKU مستخدم في المتجر ده                          |
| `IMAGE_UPLOAD_UNAVAILABLE`                              | 503    | Cloudinary مش متظبط على السيرفر ده                   |
| `IMAGE_LIMIT_REACHED`                                   | 409    | المنتج وصل أقصى عدد صور                              |
| `STOCK_CONFLICT`                                        | 409    | المخزون اتغير في النص، أعد المحاولة                  |
| `CART_EMPTY`                                            | 409    | السلة فاضية                                          |
| `PRODUCT_UNAVAILABLE`                                   | 409    | منتج في السلة مش قابل للشراء دلوقتي                  |
| `OUT_OF_STOCK`                                          | 409    | الكمية المطلوبة مش متاحة                             |
| `SHIPPING_NOT_AVAILABLE`                                | 409    | المتجر مش بيشحن للمحافظة دي                          |
| `IDEMPOTENCY_KEY_REQUIRED`                              | 400    | مفيش `Idempotency-Key` في الطلب                      |
| `IDEMPOTENCY_KEY_REUSED`                                | 409    | نفس المفتاح اتعمل بيه طلب تاني                       |
| `ORDER_NOT_CANCELLABLE`                                 | 409    | الطلب اتشحن، فمش بيتلغي                              |
| `TRACKING_REQUIRED`                                     | 422    | الشحن محتاج شركة ورقم تتبع                           |
| `PAYMENT_AMOUNT_INVALID`                                | 422    | مبلغ التحصيل مش مطابق لإجمالي الطلب                  |
| `ADDRESS_LIMIT_REACHED`                                 | 409    | وصلت أقصى عدد عناوين                                 |
| `SHIPPING_COMPANY_UNKNOWN`                              | 422    | شركة الشحن مش من قائمة المتجر                        |
| `LEDGER_UNBALANCED`                                     | 500    | قيد مش متوازن، فمش بيتكتب                            |
| `LEDGER_ENTRY_NOT_REVERSIBLE`                           | 409    | القيد ده مش قابل للعكس (أو اتعكس قبل كده)            |
| `COMMISSION_RATE_TAKEN`                                 | 409    | فيه نسبة لنفس البائع بنفس تاريخ السريان              |
| `PAYMENT_NOT_COLLECTED`                                 | 409    | لسه مفيش تحصيل على الطلب                             |
| `REMITTANCE_ALREADY_RECORDED`                           | 409    | فيه تحويل مسجل للطلب ده                              |
| `REMITTANCE_ALREADY_REVIEWED`                           | 409    | التحويل ده اتراجع قبل كده                            |
| `REMITTANCE_AMOUNT_INVALID`                             | 422    | مبلغ التحويل مش مطابق للتحصيل                        |
| `COMMISSION_ALREADY_PAID`                               | 409    | البائع مش مديون بالمبلغ ده                           |
| `RATE_LIMITED`                                          | 429    | محاولات كتير، استنى شوية                             |
| `INTERNAL_ERROR`                                        | 500    | خطأ غير متوقع (التفاصيل في اللوج بس)                 |
| `DATABASE_UNAVAILABLE`                                  | 503    | القاعدة مش متاحة                                     |

`requestId` بيرجع في الـ header `x-request-id` كمان، ولو الواجهة بعتت `x-request-id` هو بيتحفظ.

### توثيق الـ API (OpenAPI + Swagger UI)

الـ API بيوثّق نفسه، مفيش ملف مكتوب بإيد بيتحدّث لوحده:

- `GET /api/v1/docs` — Swagger UI تفاعلي، تقدر تجرّب منه أي endpoint.
- `GET /api/v1/docs/openapi.json` — نفس الوثيقة كـ **OpenAPI 3.1**.

الوثيقة بتتبني من الـ routes نفسها وقت الطلب: المسارات والـ methods من الراوترات المتركّبة فعلًا،
والتوكن والأدوار والصلاحيات من `requireAuth` و`requireRole` و`requirePermission`، والـ body
والـ query والـ params من **نفس سكيما Zod** اللي المسار بيتحقق بيها. النصوص بس (الملخص ووصف
الرد) في `src/docs/operations.js`، واختبار `tests/integration/api-docs.test.js` بيفشل لو فيه
مسار مش موثّق، أو نص لمسار مش موجود، أو عملية من غير ملخص — فالتوثيق مايقدرش يتفرّق عن الكود.

**الفتح والقفل**: الوثيقة شغالة في التطوير والاختبار، ومقفولة في الإنتاج افتراضيًا (المسار بيرد
`404` زي أي مسار مش موجود). لفتحها في بيئة منشورة: `DOCS_ENABLED=true`.

مورد بتاع حد تاني بيرجع `NOT_FOUND` مش `NOT_RESOURCE_OWNER`، إلا في المسارات اللي وجودها معلن
بطبيعته؛ التفاصيل في قسم الأدوار.

---

## 7. المصادقة والأدوار

### الـ endpoints

| Method | المسار                             | محتاج توكن  | الوصف                                                    |
| ------ | ---------------------------------- | ----------- | -------------------------------------------------------- |
| POST   | `/api/v1/auth/register`            | لا          | إنشاء حساب (`customer` أو `seller` بس) وتسجيل دخول مباشر |
| POST   | `/api/v1/auth/login`               | لا          | دخول، بيرجع access token ويحط refresh cookie             |
| POST   | `/api/v1/auth/google`              | لا          | دخول بجوجل: بيتحقق من الـ ID token ويربط الحساب أو ينشئه |
| POST   | `/api/v1/auth/refresh`             | لا (cookie) | توكن جديد + دوران الـ refresh token                      |
| POST   | `/api/v1/auth/logout`              | لا (cookie) | يلغي الجلسة الحالية ويمسح الكوكي                         |
| POST   | `/api/v1/auth/forgot-password`     | لا          | يبعت رابط إعادة تعيين على الإيميل                        |
| POST   | `/api/v1/auth/reset-password`      | لا          | يحدد كلمة مرور جديدة بالتوكن                             |
| POST   | `/api/v1/auth/verify-email`        | لا          | تأكيد الإيميل بالتوكن اللي في الرابط                     |
| POST   | `/api/v1/auth/verify-email/resend` | آه          | يبعت رابط تأكيد جديد                                     |
| GET    | `/api/v1/auth/me`                  | آه          | بيانات الحساب الحالي                                     |
| PATCH  | `/api/v1/auth/password`            | آه          | تغيير كلمة المرور بكلمة المرور الحالية                   |

مثال:

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"منى","email":"mona@example.com","password":"Passw0rd123","role":"seller"}'
```

### الدخول بجوجل

جوجل بس، مفيش مزود تاني. المتصفح بياخد **ID token** من زرار جوجل، والسيرفر بيتحقق منه بنفسه على
مفاتيح جوجل المنشورة: التوقيع، والـ issuer، والـ audience (الـ client id بتاعنا)، والصلاحية.
توكن اتعمل لتطبيق تاني أو انتهت صلاحيته بيترفض قبل أي حاجة.

```
POST /api/v1/auth/google   { "idToken": "..." }
```

- **مربوط بالإعداد**: من غير `GOOGLE_CLIENT_ID` الـ endpoint بترد `503 GOOGLE_SIGN_IN_DISABLED`
  وباقي الـ API شغال زي ما هو. مفيش مسار بيتغير لما الإعداد ينزل.
- **الحساب هو الإيميل اللي جوجل أكدته**: لو فيه حساب قديم بنفس الإيميل، بيتعمله **ربط**
  (`googleId`) مش حساب تاني، وكلمة المرور القديمة بتفضل شغالة. ولو الإيميل مربوط بحساب جوجل
  تاني، الرد `409 GOOGLE_ACCOUNT_TAKEN`.
- **`email_verified` لازم true**: إيميل جوجل مش مؤكد = `401 GOOGLE_EMAIL_NOT_VERIFIED`.
- **المربوط هو `sub` مش الإيميل**: لو الشخص غيّر إيمه عند جوجل، الحساب بيفضل هو.
- **حساب من غير كلمة مرور**: `passwordHash` بيبقى فاضي. دخول بكلمة مرور عليه بيرد
  `401 INVALID_CREDENTIALS` زي أي دخول غلط (مش 500)، وتغيير كلمة المرور بيرد
  `409 PASSWORD_NOT_SET` لحد ما يحدد واحدة من رابط إعادة التعيين.
- الحساب الجديد بيبدأ **مؤكد الإيميل** لأن جوجل أكدته، والرد بنفس شكل رد `/login`
  (access token + refresh cookie).

**المطلوب من Google Cloud Console**: OAuth client من نوع **Web application**، وتحط
**Authorized JavaScript origins** = `http://localhost:5173` في التطوير (ودومين المتجر في
الإنتاج). مفيش redirect URI: التوكن بييجي من الزرار، مفيش تحويل صفحات.

**الإعدادات**: `GOOGLE_CLIENT_ID` (لازم لتشغيل الدخول بجوجل) و`GOOGLE_CLIENT_SECRET` (محفوظ
للمراحل اللي هتحتاجه بعدين، ومابيتبعتش للمتصفح).

**الاختبار**: التحقق نفسه متغطي بطريقتين — اختبارات على الـ endpoint بـ **verifier مزيّف**
بيمثل جوجل (حساب جديد، ربط حساب قديم، إيميل مش مؤكد، حساب جوجل تاني على نفس الإيميل، التوكن
المرفوض، الإعداد الناقص)، واختبارات على الـ **verifier الحقيقي** بتتأكد إنه بيرفض توكن مش موقّع
حتى لو ادّعى الـ issuer والـ audience الصح.

### التوكنات

- **Access token**: JWT، 15 دقيقة، بيتبعت في `Authorization: Bearer <token>`. السيرفر بيتحقق منه
  وبيقرأ الحساب من القاعدة في كل طلب، فحساب اتحذف أو اتغير دوره بيقف فورًا مش بعد ربع ساعة.
- **Refresh token**: نص عشوائي (48 بايت)، **مش JWT**، مخزّن كـ SHA-256 hash في collection اسمه
  `sessions`، وبيتبعت في cookie: `httpOnly`، `SameSite=Lax`، ومساره `/api/v1/auth` بس.
- **الدوران (rotation)**: كل `refresh` بيطلع توكن جديد ويلغي القديم، وكل السلسلة اللي طلعت من
  نفس الدخول بتتشترك في `family` واحد.
- **كشف إعادة الاستخدام**: لو توكن قديم اتستخدم تاني، معناها إن حد عنده نسخة منه. السيرفر
  بيلغي **السلسلة كلها** فورًا ويرجع `REFRESH_TOKEN_REUSED`. يعني التوكن المسروق بيكشف نفسه
  بدل ما يفضل شغال جنب صاحبه.
- **الجلسات**: كل جهاز له جلسة مستقلة. الخروج بيلغي جهاز واحد، وتغيير كلمة المرور بيلغي كل
  الأجهزة التانية ويسيب الجهاز اللي غيّرها.
- **إعادة تعيين كلمة المرور**: توكن عشوائي بيتخزن hash بس، صلاحيته 30 دقيقة، بيتستخدم مرة
  واحدة، وبيعمل logout لكل الجلسات. الرد واحد سواء الإيميل موجود أو لأ، عشان مايبقاش فيه
  طريقة تكتشف بيه مين عنده حساب.

### الأدوار

- `customer`: حساب وعناوين وسلة وطلبات.
- `seller`: متجره ومنتجاته وطلباته — **مش** بيشوف أي بائع تاني.
- `admin`: كل حاجة، ومفيش تعديل على قيد مالي (التصحيح بقيد عكسي).

**مسارات الأدمن بتطلب صلاحية مش دور.** كل مسار أدمن بيقول هو محتاج إيه
(`requirePermission(PERMISSIONS.ORDERS_READ)` مثلًا)، وخريطة الدور ← الصلاحيات كلها في ملف
واحد: `src/shared/constants/permissions.js`. يعني إضافة دور `support` بعدين = سطر واحد في
الخريطة، من غير لمس أي ملف مسارات. الصلاحيات مفصولة عن بعضها عن قصد: `admin.users:roles`
(ترقية حساب) مش هي `admin.users:write` (إيقاف حساب)، و`admin.finance:*` (الدفتر والعمولات) مش
هي `admin.orders:*`. واختبار `admin.guard.test.js` بيلف على كل مسار أدمن متسجّل في الراوترات
ويتأكد إنه بيرد `401` من غير توكن و`403` لحساب عميل ولحساب بائع.

ونفس الحكاية لمسارات البائع في `guards.test.js`: كل مسار تحت `/seller` بيعلن دور `seller`، والعميل
والأدمن بياخدوا `403` عليه، والبائع بيعدّي البوابة. ونفس الملف بيتأكد إن كل مسار بيعلن نفسه محتاج
توكن بيرد `401` من غيره — على كل مسارات الـ API، مش على مسار واحد. الاتنين بيلفوا على المسارات
المتركّبة نفسها، فمسار جديد من غير `requireAuth` أو `requireRole` بيفشل الاختبار قبل ما يتنشر.

**الدور مش كفاية:** كل مورد بيتفحص كمان صاحبه مين (`requireOwnership`)، والـ middleware موجود
في `src/shared/middleware/ownership.js` وجاهز للاستخدام في S2 مع المتجر والمنتجات. قاعدتين
ثابتتين:

1. **إخفاء الوجود هو الافتراضي.** مورد بتاع حد تاني بيرجع `404` مش `403`، عشان محدش يعرف
   يتحسّس الكتالوج على متاجر أو مسودات أو طلبات غيره بمقارنة ردود السيرفر. اللي وجوده معلن
   بطبيعته (منتج منشور في الكتالوج بس مش بتاعك تعدّله) بيعمل `revealExistence: true` في
   المسار، وساعتها بيرجع `403 NOT_RESOURCE_OWNER`.
2. **مفيش admin bypass بدون أثر.** المسار اللي بيفتح `allowAdmin: true` لازم يحدد معاه
   `audit: { action, resourceType }`، وإلا الـ middleware بيرفض يتبني أصلًا. كل استخدام
   للاستثناء بيكتب قيد في `auditLogs` فيه الأدمن والمورد والمسار والوقت، والقيود دي
   append-only: مفيش تعديل ولا حذف، لا في الكود ولا على مستوى الموديل نفسه.

**الأدمن مش بيتسجل من الـ API:**

```bash
cd server
npm run create-admin -- --email admin@example.com --password "..." --name "Admin"
```

### Rate limiting

- `register` و`login` و`forgot-password` و`reset-password` و`password`: 10 محاولات كل 15 دقيقة
  لكل IP (قابل للتعديل من `.env`).
- `refresh`: 60 كل 15 دقيقة، ببودجت منفصلة، عشان حظر الدخول ما يقفلش جلسة شغالة.
- التخزين في الذاكرة، يعني لكل نسخة من السيرفر حدودها لوحدها. أول ما يبقى فيه أكتر من نسخة،
  الـ store بيتحول لـ Redis في سطر واحد.

## 8. البائع والمتجر

البائع مش بيتفعّل لوحده: الحساب بيتعمل بدور `seller`، لكن **البيع** محتاج موافقة أدمن على طلب
انضمام، وبعد الموافقة بس بيتعمل المتجر. حالة طلب الانضمام وحالة المتجر حاجتين منفصلتين عن قصد.

### الرحلة كاملة

1. البائع بيسجل من `/auth/register` بدور `seller`.
2. بيأكد إيميله. من غير تأكيد مفيش تقديم على البيع (`403 EMAIL_NOT_VERIFIED`) — عشان الأدمن
   يبقى بيتكلم مع إيميل حقيقي، ومفيش حساب وهمي بياخد وقت مراجعة.
3. بيقدّم طلب: اسم المتجر، وصفه (٢٠ حرف على الأقل)، رقم موبايل مصري، بيانات التحصيل، والموافقة
   على الشروط. الطلب بيتسجل بـ `pending`.
4. الأدمن بيراجع: يوافق، أو يرفض بسبب مكتوب، أو يطلب معلومات إضافية برسالة للبائع.
5. عند الموافقة بيتعمل المتجر بحالة `active` في نفس الـ transaction اللي بتغيّر حالة الطلب —
   مفيش لحظة يكون فيها الطلب `approved` والمتجر مش موجود.

### الـ endpoints

**البائع** — كلها محتاجة توكن بدور `seller`:

| Method | المسار                            | الوصف                                                                       |
| ------ | --------------------------------- | --------------------------------------------------------------------------- |
| POST   | `/api/v1/seller/application`      | تقديم طلب انضمام (مرة واحدة بس)                                             |
| GET    | `/api/v1/seller/application`      | طلبي + المتجر بتاعي في رد واحد                                              |
| PATCH  | `/api/v1/seller/application`      | تعديل الطلب وهو `pending` أو `more_information_required`                    |
| GET    | `/api/v1/seller/store`            | المتجر بتاعي                                                                |
| PATCH  | `/api/v1/seller/store`            | تعديل الاسم والوصف والموبايل                                                |
| GET    | `/api/v1/seller/overview`         | لوحة البائع: عدّادات الطلبات واللي مستني إجراء، المرتجعات، المنتجات، والفلوس |
| POST   | `/api/v1/seller/store/deactivate` | أوقف متجري                                                                  |
| POST   | `/api/v1/seller/store/reactivate` | رجّع متجري شغال (لو أنا اللي وقفته)                                          |

**الأدمن** — كلها محتاجة توكن بدور `admin`:

| Method | المسار                                                      | الوصف                                   |
| ------ | ----------------------------------------------------------- | --------------------------------------- |
| GET    | `/api/v1/admin/seller-applications`                         | قائمة الطلبات، فلترة بـ `status` وترقيم |
| GET    | `/api/v1/admin/seller-applications/:id`                     | طلب واحد بكل تفاصيله                    |
| POST   | `/api/v1/admin/seller-applications/:id/approve`             | موافقة (بتعمل المتجر)                   |
| POST   | `/api/v1/admin/seller-applications/:id/reject`              | رفض، لازم سبب ١٠ أحرف على الأقل         |
| POST   | `/api/v1/admin/seller-applications/:id/request-information` | طلب معلومات، برسالة للبائع              |
| GET    | `/api/v1/admin/stores`                                      | قائمة المتاجر، فلترة بـ `status`        |
| POST   | `/api/v1/admin/stores/:id/suspend`                          | تعليق المتجر، لازم سبب                  |
| POST   | `/api/v1/admin/stores/:id/reactivate`                       | رفع التعليق                             |

مثال:

```bash
curl -X POST http://localhost:4000/api/v1/seller/application \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"storeName":"نور للإلكترونيات","storeDescription":"موبايلات وإكسسوارات أصلية بضمان محلي.","phone":"01012345678","payoutMethod":{"type":"wallet","accountName":"نور محمود","accountNumber":"01012345678"},"termsAccepted":true}'
```

### آلة الحالة الأولى: الطلب

```
pending ──► more_information_required ──► pending
   │                    │
   ├──► approved ◄──────┤
   └──► rejected ◄──────┘
```

| من                          | إلى                                                    | مين اللي بيعملها |
| --------------------------- | ------------------------------------------------------ | ---------------- |
| `pending`                   | `more_information_required` / `approved` / `rejected`  | الأدمن           |
| `more_information_required` | `pending` (بعد تعديل البائع) / `approved` / `rejected` | البائع أو الأدمن |
| `approved`                  | —                                                      | نهائي            |
| `rejected`                  | —                                                      | نهائي            |

### آلة الحالة التانية: المتجر

```
active ──► suspended ──► active        (التعليق ورفعه: أدمن بس)
   │
   └──► deactivated ──► active         (الإيقاف والرجوع: البائع)
```

| من            | إلى           | مين اللي بيعملها |
| ------------- | ------------- | ---------------- |
| `active`      | `suspended`   | أدمن             |
| `active`      | `deactivated` | البائع           |
| `suspended`   | `active`      | أدمن بس          |
| `deactivated` | `active`      | البائع أو الأدمن |

أي انتقال مش في الجدول بيرجع `409 INVALID_STATE_TRANSITION`، والرسالة بتقول من إيه لإيه.
الجدولين في ملف واحد (`modules/seller/seller.states.js`) والخدمة بتستخدمهم، فالتحقق من الحالة
مش مكرر في كل controller.

### ليه الحالتين منفصلين

طلب اتوافق عليه واتعمل له متجر، وبعدين المتجر اتعُلّق — الطلب بيفضل `approved`. لو دمجناهم في
حقل واحد، كل تعليق كان هيضيّع تاريخ الموافقة، وكل موافقة جديدة كانت هتكتب فوق قرار قديم.
`store.status` بيقول "يقدر يبيع دلوقتي ولا لأ"، و`application.status` بيقول "اتقبل في المنصة ولا لأ".

### ليه التعليق للأدمن بس

الإيقاف من حق البائع (هو صاحب المتجر)، لكن رفع التعليق مش من حقه — التعليق قرار إداري، ولو
البائع يقدر يرفعه يبقى مفيش تعليق. الفرق ده متسجل في `SELLER_STORE_TRANSITIONS` مش في شرط جوه
الـ controller: البائع مش هيقدر حتى يبعت الطلب.

### الطلب نهائي بعد الموافقة أو الرفض

مفيش "أعد التقديم" بعد الرفض، ومفيش تعديل على اسم المتجر أو بيانات التحصيل بعد الموافقة من
مسار الطلب. السبب: بيانات التحصيل بالذات لو اتغيرت بعد الموافقة من غير مراجعة، تبقى الموافقة
على شخص تاني. أي تعديل على المتجر بعد كده بيمشي من `PATCH /seller/store` وبيسجل في التدقيق.
(إعادة التقديم بعد الرفض هتيجي مع مسار استئناف في Phase 2 لو احتجناه.)

### بيانات التحصيل

بتتخزن في `sellerProfiles.payoutMethod` كـ `{ type: "wallet" | "bank", accountName, accountNumber }`،
ورقم الحساب **مش بيتخزن نص صريح**: بيتشفر بـ AES-256-GCM بمفتاح من البيئة (`PAYOUT_ENCRYPTION_KEY`،
٣٢ بايت)، ولكل قيمة IV عشوائي جديد والـ auth tag متخزن معاها، فأي تعديل على القيمة المتخزنة بيفشل
في الفك ومش بيرجع رقم غلط. الشكل المتخزن سطر واحد: `v1.<iv>.<tag>.<ciphertext>`.

- السيرفر **بيرفض يشتغل** لو المفتاح ناقص أو طوله غلط، عشان مايبقاش فيه أي مسار بيخزن الرقم صريح.
- مين بيشوف الرقم كامل: مسارات الأدمن بس. البائع بيشوف `accountNumber: null` ومعاه
  `accountNumberMasked: "••••5678"`، والقيمة الكاملة مش بتخرج في أي رد للبائع، ولا في رد الإنشاء.
- الـ validation بيرفض القيمة المقنّعة (`••••5678`) لو رجعت تتخزن تاني، عشان مايتكتبش القناع مكان الرقم.
- توليد المفتاح: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
- تغيير المفتاح بعد ما يبقى فيه بيانات معناه إن الأرقام القديمة مش هتتقرأ. دوران المفاتيح محتاج
  سكربت بيقرأ القديم بالمفتاح القديم ويعيد تشفيره بالجديد، مش تغيير متغير بيئة.

### سجل التدقيق

كل قرار أدمن (موافقة، رفض، طلب معلومات، تعليق، رفع تعليق) بيكتب قيد في `auditLogs`:

```json
{
  "actor": "6b15fe8de780d5eece679d64",
  "actorRole": "admin",
  "action": "seller.application.approve",
  "resourceType": "SellerApplication",
  "resourceId": "6b15fe8ef4c331a1aaeb178b",
  "metadata": { "message": "Please send a clearer photo of your national ID." },
  "createdAt": "2026-12-07T00:32:14.614Z"
}
```

القواعد على مستوى الموديل مش على مستوى الكود بس: أي `update` أو `delete` على الـ collection
بيرمي خطأ، فالتصحيح بقيد جديد مش بتعديل القديم. ده نفس السبب اللي خلى `auditLogs` تبدأ من S1.

### `requireActiveStore`

ميدلوير جاهز (`modules/seller/store.middleware.js`) بيرفض أي طلب بيع لو المتجر مش `active`
بـ `403 STORE_NOT_ACTIVE`. لسه مش متركّب على أي مسار لأن المنتجات والطلبات هي اللي هتستخدمه
في S3/S4.

---

## 9. الكتالوج والمخزون

### شجرة التصنيفات

ثلاث مستويات كفاية لمنصة زي دي: قسم ← نوع ← تفصيل. الشجرة متخزنة مسطحة مع `ancestors`
(materialized path)، فـ "كل حاجة تحت القسم ده" استعلام واحد على index بدل ما نلف على الشجرة.

- النقل بيعدّل مسار الشجرة الفرعية كلها مرة واحدة، وبيرفض النقل لو هيخلي أي قسم تحت التالت.
- مفيش حذف لقسم لسه فيه أقسام تحته (`CATEGORY_HAS_CHILDREN`) أو منتجات (`CATEGORY_HAS_PRODUCTS`).
- القسم المقفول (`isActive: false`) بيختفي من الشجرة العامة ومن صفحته، وبتختفي معاه منتجاته
  من الكتالوج — إخفاء قسم طريقة شرعية لوقف قسم كامل.

### المنتج والـ variant

اللي بيتباع فعلًا هو الـ **variant**: SKU، سعر، مخزون، وخصائص (`color: red`, `size: M`).
المنتج نفسه هو الغلاف: اسم ووصف بلغتين، تصنيف، صور، وحالة.

- الفلوس **أرقام صحيحة بالقروش** (`120000` = ١٢٠٠ جنيه)، مش `float` ولا نص.
- المنتج بيخزن `priceFrom` / `priceTo` محسوبين من الـ variants النشطة، عشان الترتيب والفلترة
  بالسعر يحصلوا من غير ما نفك الـ array في كل استعلام.
- SKU فريد جوه المتجر (index فريد على `{ store, variants.sku }`)، فالمنتجات المختلفة في نفس
  المتجر مش بتشارك SKU.
- `slug` المنتج فريد على مستوى المنصة كلها، عشان الرابط يبقى `/products/wireless-headphones`.

### قواعد النشر

النشر **مباشر** بعد التحقق، مفيش طابور موافقة (زي ما الـ brief بيقول). الشرط الوحيد إن المنتج
يبقى قابل للبيع فعلًا:

1. التصنيف موجود ومفتوح.
2. صورة واحدة على الأقل.
3. variant نشط واحد على الأقل.
4. كل variant نشط: SKU موجود، سعر أكبر من صفر، ومخزون رقم صحيح.
5. سعر "قبل الخصم" لو موجود لازم يبقى أعلى من السعر.

لو أي شرط ناقص، النشر بيرجع `409 PRODUCT_NOT_PUBLISHABLE` ومعاه **كل** الأسباب في `details`،
مش أول سبب بس.

### الحالات: draft / published / hidden

| من          | إلى         | مين                      |
| ----------- | ----------- | ------------------------ |
| `draft`     | `published` | البائع (بعد قواعد النشر) |
| `published` | `draft`     | البائع (إيقاف مؤقت)      |
| `published` | `hidden`    | الأدمن، بسبب مكتوب       |
| `hidden`    | `published` | الأدمن (رفع الإخفاء)     |

المنتج المخفي **مقفول** على البائع: ميقدرش يعدّله ولا ينشره ولا يخفيه بنفسه، وإلا كان يقدر
يلف حول قرار الأدمن بتعديل الإعلان أو إعادة نشره. كل قرار أدمن هنا بيتكتب في `auditLogs`
(`product.hide`, `product.restore`).

### الـ endpoints

**عام** (مفيش توكن):

| Method | المسار                          | الوصف                                                                     |
| ------ | ------------------------------- | ------------------------------------------------------------------------- |
| GET    | `/api/v1/categories`            | شجرة الأقسام المفتوحة                                                     |
| GET    | `/api/v1/categories/:slug`      | قسم + أقسامه الفرعية                                                      |
| GET    | `/api/v1/products`              | الكتالوج: `category`, `store`, `q`, `minPrice`, `maxPrice`, `sort`, ترقيم |
| GET    | `/api/v1/search/suggestions?q=` | اقتراحات الكتابة: منتجات وأقسام ومتاجر                                    |
| GET    | `/api/v1/governorates`          | الـ27 محافظة، بكود ثابت واسم بالعربي والإنجليزي                           |
| GET    | `/api/v1/products/:slug`        | منتج منشور من متجر شغال                                                   |

**البائع** (دور `seller` + متجر `active`):

| Method         | المسار                                                  | الوصف                                   |
| -------------- | ------------------------------------------------------- | --------------------------------------- |
| GET            | `/api/v1/seller/products/low-stock?threshold=5`         | الأسطر اللي المخزون بتاعها قرّب يخلص     |
| GET            | `/api/v1/seller/products`                               | منتجاتي، فلترة بالحالة وبحث             |
| POST           | `/api/v1/seller/products`                               | منتج جديد (يبدأ `draft`)                |
| GET / PATCH    | `/api/v1/seller/products/:id`                           | منتج واحد / تعديل الاسم والوصف والتصنيف |
| POST           | `/api/v1/seller/products/:id/publish`                   | نشر                                     |
| POST           | `/api/v1/seller/products/:id/unpublish`                 | رجوع لـ `draft`                         |
| POST           | `/api/v1/seller/products/:id/variants`                  | إضافة variant                           |
| PATCH / DELETE | `/api/v1/seller/products/:id/variants/:variantId`       | تعديل / حذف variant                     |
| POST           | `/api/v1/seller/products/:id/variants/:variantId/stock` | ضبط المخزون                             |
| GET            | `/api/v1/seller/products/:id/movements`                 | حركة المخزون                            |
| POST           | `/api/v1/seller/products/:id/images/signature`          | توقيع رفع صورة على Cloudinary           |
| POST / DELETE  | `/api/v1/seller/products/:id/images`                    | ربط صورة / فكها                         |

**الأدمن**:

| Method                | المسار                               | الوصف                              |
| --------------------- | ------------------------------------ | ---------------------------------- |
| GET                   | `/api/v1/admin/categories`           | كل الأقسام بما فيها المقفولة       |
| POST / PATCH / DELETE | `/api/v1/admin/categories[/:id]`     | إنشاء، تعديل، نقل، حذف             |
| GET                   | `/api/v1/admin/products`             | كل المنتجات، فلترة بالحالة والمتجر |
| POST                  | `/api/v1/admin/products/:id/hide`    | إخفاء بسبب                         |
| POST                  | `/api/v1/admin/products/:id/restore` | رفع الإخفاء                        |

### الصور على Cloudinary

السيرفر **مش بيلمس بايتات الصور**. بيوقّع رفع مباشر للمتصفح:

```
POST /api/v1/seller/products/:id/images/signature
→ { upload: { uploadUrl, fields: { api_key, timestamp, folder, signature } } }
```

المتصفح يرفع الملف على `uploadUrl` بالحقول دي، وبعدين يبعت `publicId` و`url` على
`POST /images` عشان يتربطوا بالمنتج. التوقيع SHA-1 على البارامترات مرتبة + الـ API secret.

- Cloudinary **اختياري عند التشغيل**: من غير `CLOUDINARY_*` السيرفر بيشتغل عادي، بس مسار
  التوقيع بيرجع `503 IMAGE_UPLOAD_UNAVAILABLE` بدل ما يدّعي إنه شغال.
- حذف الصورة بيفكها من المنتج الأول وبعدين يحاول يحذفها من Cloudinary؛ لو Cloudinary مش
  متاح، العملية بتنجح والملف بيتسجل في اللوج كـ housekeeping ناقص، مش خطأ للمستخدم.
- أقصى ٨ صور للمنتج.

### المخزون

كل تغيير في عدد المخزون بيتكتب في `inventoryMovements` (append-only على مستوى الموديل):

```json
{
  "variantId": "...",
  "sku": "HP-BLACK",
  "delta": -3,
  "stockAfter": 2,
  "reason": "manual_adjustment",
  "note": "Two were damaged in the shop"
}
```

- الأسباب: `initial` (أول رصيد)، `manual_adjustment`، و`order` / `order_cancelled` /
  `return` / `damaged` محجوزة لـ S4.
- ضبط المخزون بيمشي في transaction: تحديث العدد بشرط إنه لسه زي ما اتقرأ (عشان تابين مش
  يكتبوا فوق بعض)، وكتابة الحركة في نفس الـ transaction. لو العدد اتغير في النص:
  `409 STOCK_CONFLICT`.
- العدد مش بيتعدل من بره الحركة، ومفيش `update` ولا `delete` على الحركات.

### ملاحظات على الحدود الحالية

- البحث بالاسم بـ regex على العربية والإنجليزية، مش text index. كفاية لمرحلة أولى؛ لو الكتالوج
  كبر، الفهرسة النصية (أو Meilisearch) تيجي في Phase 2.
- فلترة الكتالوج بتجيب IDs المتاجر النشطة الأول (`Store.distinct`) — مقبول على الحجم الحالي،
  ولو المتاجر بقت كتير يتحول لـ aggregation بـ `$lookup`.

---

## 10. السلة والـ Checkout والطلبات

### السلة

سلة واحدة لكل حساب، وبتخزّن **مراجع وكميات بس — مفيش سعر جوّاها**. السعر والمخزون بيتقروا من
القاعدة في لحظة الـ `Checkout`:

- سلة اتفتحت أسبوع ما بتقفلش سعر قديم، وما بتوعدش بمخزون مش موجود.
- شاشة السلة بتاخد من السيرفر سعر كل سطر الحالي، والكمية المتاحة، و`sellable` + `problem`
  للسطر اللي بقى مش قابل للشراء (منتج اتشال من الكتالوج، متجر متوقف، منتج مش منشور، أو الكمية
  أقل من المطلوب). السطر بيفضل ظاهر بسببه بدل ما يختفي من نفسه.
- الواجهة مابتخزّنش نسخة من السلة: كل إضافة أو تغيير كمية أو شيل بيروح للسيرفر، والدرج بيرسم
  من رد السيرفر نفسه. يعني سعر قديم أو كمية قديمة مستحيل يفضلوا معروضين في تاب مفتوح من بدري.
- مفيش حد للكمية في الواجهة (كان ٩): السيرفر هو اللي بيقول المتاح، والسطر بيظهر بسببه لو
  الكمية أكتر من المخزون، بدل ما الزرار يقف عند رقم من عند الواجهة.
- نص الدرج بيقول الحقيقة: الشحن بيتحسب في الـ checkout، ومفيش ضرائب في المرحلة دي.

| Method | Path                         | إيه اللي بيعمله                          |
| ------ | ---------------------------- | ---------------------------------------- |
| GET    | `/api/v1/cart`               | السلة بأسعارها الحالية                   |
| POST   | `/api/v1/cart/items`         | إضافة (نفس الـ variant بيتجمع مش بيتكرر) |
| PATCH  | `/api/v1/cart/items/:itemId` | تغيير الكمية                             |
| DELETE | `/api/v1/cart/items/:itemId` | شيل سطر                                  |
| DELETE | `/api/v1/cart`               | تفريغ السلة                              |

### الـ Checkout

```
POST /api/v1/orders
Idempotency-Key: 8..200 حرف
{ "addressId": "...", "contactPhone": "01012345678" }
أو  { "address": { ... }, "contactPhone": "01012345678" }   لعنوان مش محفوظ
```

الطلب كله بيتم في **transaction واحدة**:

1. خصم المخزون لكل سطر، بشرط جوّه التحديث نفسه.
2. `Parent Order` واحد.
3. `Seller Order` لكل متجر + `Shipment` لكل `Seller Order`.
4. حركة مخزون `order` لكل سطر.
5. تفريغ السلة.

لو أي خطوة فشلت، كل حاجة بترجع زي ما كانت — مفيش طلب بمخزون ناقص، ولا مخزون مخصوم بلا طلب.

#### شاشة الـ Checkout عند العميل

الواجهة مابتجمّعش الطلب من غير ما العميل يشوف الأرقام الأول. الترتيب:

1. العنوان (محفوظ أو جديد) + `contactPhone`.
2. أول ما المحافظة تتحدد، الواجهة بتطلب `POST /api/v1/orders/quote` (بعد ما الكتابة تهدى،
   مش مع كل حرف) وبتوري **لكل متجر** رسوم الشحن ومدة التوصيل اللي المتجر وعد بيها وإجمالي المتجر.
3. اللي المتجر مش بيشحن له بيظهر باسمه في قائمة منفصلة، و«تأكيد الطلب» بيفضل مقفول طول ما
   فيه سطر مش قادر يتسعّر.
4. الإجمالي قبل التأكيد: المجاميع + الشحن + ضرائب بصفر (Phase 1)، والضريبة مكتوبة على الطلب
   نفسه (`taxMinor: 0`) مش محسوبة في الواجهة.
5. التأكيد بيبعت `Idempotency-Key` ثابت للشاشة دي، فدوسة مرتين أو ريفريش بعد ما الطلب اتعمل
   ما بيعملوش طلب تاني.

وبعد الطلب العميل بيروح على `/orders/:id`: قائمة `/orders` فيها كل طلباته وحالة كل واحد، وصفحة
الطلب فيها الأجزاء والـ timeline، وزرار الإلغاء ظاهر طول ما الطلب `pending` أو `confirmed` بس.

#### بيانات التواصل

رقم الموبايل اللي شركة الشحن بتكلّم عليه حقل **إجباري** في الـ checkout اسمه `contactPhone`،
مش نفس رقم العنوان: رقم العنوان بيوصف التسليم، و`contactPhone` هو اللي الكورير بيتصل بيه
فعلًا. الاثنين بيتحفظوا، و`contactPhone` بينزل على `Parent Order` وعلى كل `Seller Order`.

- التحقق بنفس قاعدة أرقام الموبايل المصرية اللي العناوين بتستخدمها (010/011/012/015 + ٨ أرقام،
  بـ `+20` أو `0020` أو من غيرهم)، وبيتخزن في صورة واحدة محلية: `+20 100 987 6543` و
  `01009876543` نفس الرقم.
- ناقص أو مش موبايل مصري: `422 VALIDATION_ERROR` باسم الحقل، والطلب ما بيتعملش أصلًا.
- العميل بيعرض الحقل جاهز من رقم العنوان الافتراضي عشان ما يكتبوش تاني، لكنه بيفضل قابل
  للتعديل وبيتبعت مع الطلب — السيرفر ما بيخمّنش رقم بدل العميل.

**الإيميل مش جزء من الطلب اللي بيتبعت**: الـ checkout مابيقراش إيميل من الـ body خالص. الطلب
بياخد إيميل الحساب اللي عامل دخول (`customerEmail`) وقت الـ checkout، ولو العميل بعت إيميل تاني
في الـ body بيتجاهله — فيه اختبار بيبعت إيميل مختلف وبيتأكد إن اللي على الطلب هو إيميل الحساب.

#### آخر قطعة مش بتتباع مرتين

الشرط جوّه التحديث، مش قبله:

```js
Product.findOneAndUpdate(
  { _id, variants: { $elemMatch: { _id: variantId, isActive: true, stock: { $gte: quantity } } } },
  { $inc: { 'variants.$.stock': -quantity } },
  { session },
);
```

قراءة المخزون وبعدين خصمه بتخلي اتنين يشوفوا «فاضل ١» في نفس اللحظة ويبيعوه الاتنين. هنا
التحديث بيفشل لو الشرط مابقاش صحيح، والناتج الفاضي بيجهض الـ transaction كلها بـ
`409 OUT_OF_STOCK`. فيه اختبار بيعمل الحالة دي بالظبط: عميلين، آخر قطعة، طلبين في نفس اللحظة —
واحد بس بينجح، والمخزون بيبقى صفر، وطلب واحد في القاعدة.

#### السعر بيتقرأ وقت الـ Checkout

السعر والاسم والـ SKU والخصائص والصورة والكمية والعنوان بيتحفظوا `Snapshot` على
`Seller Order`. تعديل المنتج بعد كده مش بيغيّر اللي العميل اتفق عليه.

كل سطر بيحفظ `_id` خاص بيه — المرتجع ونافذة الـ ١٤ يوم بيشاوروا على سطر واحد — والسعر والخصم
منفصلين: `unitPriceMinor` و`discountMinor` و`lineTotalMinor`. الفلوس كلها بالقرش، والواجهة هي
اللي بتكتبها جنيه.

الضريبة بتتسجل على الطلب من أول طلب في Phase 1 وهي صفر (`taxMinor: 0`) على `Parent Order`
وعلى كل `Seller Order` (OPEN-13). النسبة لما تيجي بتطبق على الطلبات الجديدة، مش بترحيل.

#### الشحن

سعر الشحن لكل محافظة في إعدادات المتجر، ومفتاحه الـ slug من قائمة الـ ٢٧ محافظة:

```
PATCH /api/v1/seller/store/shipping
{
  "rates": { "cairo": 5000, "giza": 6000 },
  "duration": { "minDays": 2, "maxDays": 5 },
  "defaultCompany": "Aramex"
}
```

- `duration` مدة التوصيل اللي المتجر بيوعد بيها (أقل مدة ≤ أطول مدة)، وبتنزل في الـ quote
  كـ `deliveryDays` لكل متجر، فالعميل بيشوفها قبل ما يأكد (OPEN-07).
- `defaultCompany` شركة الشحن الافتراضية، ولازم تكون واحدة من شركات المتجر المسجلة، وإلا
  `422 SHIPPING_COMPANY_UNKNOWN`؛ و`null` بيمسحها، وشيل الشركة من القائمة بيمسحها لوحدها.

- المتجر اللي مالوش سعر لمحافظة العميل مش بيقدر يتباع له: `409 SHIPPING_NOT_AVAILABLE` باسمه.
- الرسوم بتتحفظ على `Shipment` للمطابقة مع شركة الشحن، و**مش** جزء من أساس العمولة (OPEN-02).

#### الـ Idempotency

- الهيدر إجباري: `400 IDEMPOTENCY_KEY_REQUIRED` لو ناقص.
- فهرس فريد على `(customer, idempotencyKey)` هو الحكم، مش شرط في الكود.
- نفس المفتاح + نفس الطلب = نفس الطلب (`200`، ونفس الـ `id`).
- نفس المفتاح + سلة مختلفة = `409 IDEMPOTENCY_KEY_REUSED`. البصمة (`requestHash`) SHA-256 على
  العنوان و`contactPhone` والملاحظة والسطور والكميات.
- اتنين بنفس المفتاح في نفس اللحظة: واحد بس بيكتب، والتاني بياخد `E11000` ويرد بطلب الأول.

### الطلبات: حالتين منفصلتين

**حالة الطلب** (السلعة فين) و**الحالة المالية** (الفلوس فين) حقلين منفصلين، ومحدش بيكتب في حقل
التاني. طلب متسلّم مش معناه إن فلوس اتقبضت، وطلب ملغي مش معناه حاجة عن فلوس عمرها ما اتقبضت.

| من                | لـ                              | مين                        |
| ----------------- | ------------------------------- | -------------------------- |
| `pending`         | `confirmed`                     | البائع                     |
| `confirmed`       | `processing`                    | البائع                     |
| `processing`      | `shipped`                       | البائع                     |
| `shipped`         | `delivered` / `delivery_failed` | البائع                     |
| `delivered`       | `returned`                      | البائع أو الأدمن           |
| `delivery_failed` | `returned`                      | البائع                     |
| `pending`         | `cancelled`                     | العميل أو البائع أو الأدمن |
| `confirmed`       | `cancelled`                     | العميل أو الأدمن           |
| `processing`      | `cancelled`                     | الأدمن                     |

- البائع بيلغي في `pending` بس (OPEN-10): بعد ما الطلب يتأكد يبقى فيه تكلفة تجهيز حقيقية،
  والقرار وقتها للإدارة مش للبائع.

- كل انتقال بيتسجل في `orderTransitions` (append-only) بـ `from` / `to` / `actorRole` /
  `reason` / الوقت. مفيش `update` ولا `delete` عليها.
- الكتابة بشرط الحالة اللي اتقرأت: اتنين دوسوا «تأكيد» في نفس اللحظة، واحد بس بينجح.
- `shipped` مش بيمشي من غير شركة الشحن ورقم التتبع: `422 TRACKING_REQUIRED` (OPEN-07: البائع
  بيختار بعد ما يقبل، ويقدر يغيّرها قبل الشحن).
- `delivered` بيسجل مبلغ التحصيل الفعلي، ولازم يساوي إجمالي `Seller Order`: الـ COD بيحصّل
  الإجمالي، وأي فرق نزاع مالي مكانه الـ ledger (S6) مش تخمين في الـ API.

**الحالة المالية** لكل `Seller Order`:
`not_collected → collected → remitted → reconciled`، وفروع `disputed` / `reversed` /
`adjustment_required`. الـ `Checkout` بيبدأها `not_collected`، والتسليم بيحولها `collected`
بمبلغ التحصيل وتاريخه. الـ `remitted` و`reconciled` بيستنوا S6، لأنهم بيحتاجوا الـ ledger.

### حالة الـ `Parent Order` محسوبة

الـ `Parent Order` **مالهاش حقل حالة**، وحالتها بتتحسب من الـ `Seller Orders` كل قراءة:

- كلهم نفس الحالة → هي.
- فيهم حاجة لسه شغالة → أقلهم تقدماً (طلب متسلّم + طلب متشحن = متشحن).
- كلهم خلصوا بحالات مختلفة → `closed`.

نفس الفكرة للفلوس: `not_collected` / `partially_collected` / `collected` / `reconciled`.

وإجماليات الـ `Parent Order` بتتحدث مع الأجزاء: لو بائع لغى، الإجمالي بينزل على اللي عاش
(OPEN-08)، ولو الطلب كله اتلغى بيبقى صفر — كل جزء بيحتفظ بإجماليه في سجله.

### الإلغاء والمخزون

- العميل بيلغي قبل ما البائع يجهّز. بعد كده `409 ORDER_NOT_CANCELLABLE`.
- الإلغاء بيرجّع المخزون وبيعمل حركة `order_cancelled`.
- `delivery_failed` **مش** بيرجّع المخزون: الشحنة لسه مع شركة الشحن. الرجوع بيحصل على
  `returned`، وحركة `return`.
- حارس `stockRestoredAt` بيمنع رجوع المخزون مرتين لو الطلب عدّى على الفشل وبعدين الرجوع.

### مين بيشوف إيه

| الدور  | بيشوف                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------- |
| العميل | طلباته بكل أجزائها والـ timeline                                                                            |
| البائع | `Seller Orders` بتاعته، وعنوان التوصيل، ورقم الـ `Parent Order` بس — مش الأجزاء التانية ولا الإجمالي الكامل |
| الأدمن | كل حاجة، وكل تغيير بيعمله بيتسجل في `auditLogs`                                                             |

### تتبع الشحنة

الشحنة ليها مسارين منفصلين، وده مقصود:

- `Seller Order.status` = الطلب في الشغل (اتأكد، اتجهّز، اتشحن، اتسلّم). بيتغيّر بانتقال
  مسجّل ومين عمله، ووقت التسليم هو اللي بيكتب التحصيل والقيود.
- `Shipment.trackingStatus` = الشحنة على الطريق عند شركة الشحن. البائع (أو الأدمن) بيسجّل
  اللي شركة الشحن بتقوله، وكل تسجيل بيتحفظ في `shipmentEvents` **append-only** بالوقت اللي
  قالته الشركة مش وقت الكتابة.

الحالات: `picked_up` ← `in_transit` ← `out_for_delivery` ← `delivered`، وفيهم `delivery_failed`
و`returned_to_sender`. `delivered` و`returned_to_sender` بيقفلوا المسار، وأي تسجيل بعدهم
`409 INVALID_STATE_TRANSITION`.

**قاعدة مهمة:** تسجيل «تم التسليم» عند شركة الشحن **مش** بيعمل تسليم ولا تحصيل ولا قيد.
الكاش ما بيتحسبش إلا لما البائع نفسه يسجّل التسليم ويحدد المبلغ اللي اتحصّل، لأن ده اللحظة
اللي الفلوس بتبقى موجودة فيها فعلًا.

| Method | Path                                        | إيه اللي بيعمله                                                        |
| ------ | ------------------------------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/v1/orders`                            | الـ Checkout                                                           |
| POST   | `/api/v1/orders/quote`                      | تسعير السلة لمحافظة، من غير ما يتعمل طلب                               |
| GET    | `/api/v1/orders`                            | طلباتي                                                                 |
| GET    | `/api/v1/orders/:id`                        | طلب واحد + الأجزاء + الـ timeline                                      |
| POST   | `/api/v1/orders/:id/cancel`                 | إلغاء اللي لسه ما اتشحنش                                               |
| GET    | `/api/v1/seller/orders`                     | طلبات متجري: `status`, `paymentStatus`, `q`, `from`, `to`, ترقيم       |
| GET    | `/api/v1/seller/orders/:id`                 | طلب واحد من متجري                                                      |
| POST   | `/api/v1/seller/orders/:id/transitions`     | `{ to, reason?, shippingCompany?, trackingNumber?, collectedAmount? }` |
| POST   | `/api/v1/seller/orders/:id/shipment/events` | `{ status, note?, location?, occurredAt? }` — تسجيل مسار الشحنة        |
| GET    | `/api/v1/admin/orders`                      | كل الـ `Seller Orders`                                                 |
| GET    | `/api/v1/admin/orders/:id`                  | طلب واحد + العميل والعنوان                                             |
| POST   | `/api/v1/admin/orders/:id/transitions`      | تعديل أدمن + قيد تدقيق                                                 |

### البحث في طلبات المتجر

`GET /api/v1/seller/orders` بياخد `status` و`paymentStatus`، وبحث حر `q` بيدور في رقم الطلب،
واسم المستلم، ورقم الموبايل اللي المندوب بيكلمه. و`from`/`to` بيحدّوا يوم الإنشاء، و`to` شامل
اليوم كله، والتواريخ بتتقري UTC زي ما هي متخزنة.

### البحث العربي

البحث في `/api/v1/products?q=` بيدوّر بالحروف مش بالاسم المتسجل بالظبط:

- تطبيع عربي قبل المقارنة: الألف بالهمزة أو المدة (أ إ آ) بتبقى ألف، والى بتبقى ي، والتاء المربوطة
  بتبقى ه، والتشكيل والتطويل بيتشالوا، والأرقام العربية بتتحول لاتيني. يعني «احمد» = «أحمد»،
  و«مكتبه» = «مكتبة».
- كل كلمة في البحث لازم تظهر جوه النص، فجزء الكلمة بيلاقي الكلمة: «مكتب» بيلاقي «مكتبة النور».
- لو الحروف زي ما اتكتبت ملقتش حاجة، بيجرّب الغلطة القريبة بالـ trigrams: «مكتبا النور» بيلاقي
  «مكتبة النور» لأنهم بيتشاركوا معظم الـ trigrams.

التطبيع والـ trigrams بيتخزنوا في `search` على المستند نفسه، وبيتبنوا في pre-save hook على الموديل،
فمستحيل يختلفوا عن الاسم اللي اتكتب.

`GET /api/v1/search/suggestions?q=` بيرجّع اقتراحات الكتابة: منتجات وأقسام ومتاجر، كل واحد بـ `type`
و`slug` و`label` بالعربي والإنجليزي. مسقوفة على 4 منتجات + 2 أقسام + 2 متاجر = 8، عشان تبان في نظرة
واحدة فوق الكيبورد، والمنتجات واخدة أكبر نصيب لأنها اللي الباحث بيدوّر عليها. الاقتراحات عامة، ومش
بتوري منتج `draft` ولا متجر موقوف، ولا بتفتح باب لمسودة بائع تاني.

### لوحة البائع

`GET /api/v1/seller/overview` بترجّع صورة واحدة سريعة للبائع: عدّادات الطلبات لكل حالة،
واللي مستني منه إجراء دلوقتي (يأكد طلب، أو يشحن طلب مؤكد)، والمرتجعات اللي محتاجة قرار،
وعدّادات المنتجات بما فيها اللي خلص مخزونها، والفلوس اللي لسه مع شركة الشحن وآخر تحويل سجّله.

العدّادات بتتحسب من السجلات نفسها مش من رقم مخزّن، فمستحيل تتأخر عن الواقع. و`needsAction`
فيه خطوات البائع بس: إيقاف المتجر من الأدمن أو تحديث شحنة من شركة الشحن مش حاجة البائع يعملها،
فمش محتسبة عليه.

`GET /api/v1/seller/products/low-stock?threshold=5` بيرجّع سطور المخزون اللي وصلت للحد ده أو
أقل، الأقل الأول، من المنتجات المنشورة بس.

### تسعير السلة قبل الطلب

`POST /api/v1/orders/quote` بيسعّر سلة العميل لمحافظة من غير ما يعمل طلب: بيرجّع لكل متجر
الـ subtotal ورسوم الشحن، والإجمالي، والسطور اللي مش قادر يسعّرها.

الـ quote والـ checkout بيمشوا في نفس الدالة (`priceLines`)، فمستحيل يختلفوا: لو التسعير
اتغيّر في مكان، الاتنين بيتغيّروا مع بعض. الفرق الوحيد إن الـ quote بيرجّع السطور اللي فيها
مشكلة في الـ payload بدل ما يرفض السلة كلها، لأن العميل محتاج يشوف إيه اللي يشيله. لكن
المحافظة اللي المتجر مش بيشحنها لسه بترجع `409 SHIPPING_NOT_AVAILABLE` زي الـ checkout
بالظبط.

الشحن هو سعر المتجر للمحافظة زي ما هو. مفيش قاعدة شحن مجاني على السيرفر.

### عناوين العملاء

`/api/v1/addresses` — إضافة، تعديل، حذف، وتعيين الافتراضي. المحافظة من القائمة الثابتة،
والموبايل المصري بس، وبيتخزن بشكل واحد (`01xxxxxxxxx`) عشان رقمين مكتوبين بشكلين يبقوا رقم
واحد. أول عنوان بيبقى الافتراضي، وحذف الافتراضي بيرقّي اللي بعده، وأقصى ١٥ عنوان للحساب.

---

## 11. الفلوس: العمولة والـ Ledger

الفلوس في المنصة دي مابتعديش على المنصة: شركة الشحن بتحصّل من العميل، وبتحوّل للبائع،
والمنصة بتسجّل عمولتها **مديونية على البائع** والبائع بيسددها بتحويل منفصل (OPEN-01).
عشان كده الـ ledger بيوصف الواقع ده مش بيخترع صندوق فلوس مش موجود.

### الحسابات الخمسة

| الحساب                  | النوع  | بيعبّر عن إيه                           |
| ----------------------- | ------ | -------------------------------------- |
| `cod_in_transit`        | أصل    | كاش اتحصّل من العميل ولسه مع شركة الشحن |
| `seller_payable`        | التزام | اللي سلسلة التحصيل مديناه للبائع       |
| `commission_receivable` | أصل    | عمولة المنصة المستحقة على البائع       |
| `commission_revenue`    | إيراد  | دخل المنصة                             |
| `platform_cash`         | أصل    | فلوس المنصة اللي وصلتها فعلًا           |

### القيود

كل قيد بيلمس حسابين، والمجموع المدين = المجموع الدائن، والمبالغ أعداد صحيحة بالقروش:

| الحدث                | مدين                    | دائن                    | إمتى                      |
| -------------------- | ----------------------- | ----------------------- | ------------------------- |
| `cod_collection`     | `cod_in_transit`        | `seller_payable`        | التسليم والتحصيل          |
| `commission`         | `commission_receivable` | `commission_revenue`    | نفس اللحظة                |
| `cod_remittance`     | `seller_payable`        | `cod_in_transit`        | البائع يسجل تحويل الشركة  |
| `commission_payment` | `platform_cash`         | `commission_receivable` | الإدارة تسجل تحويل البائع |
| `reversal`           | عكس القيد               | عكس القيد               | تصحيح، مع `reversalOf`    |

- `ledgerEntries` **append-only**: مفيش `update` ولا `delete` على مستوى الموديل، والتصحيح بقيد
  عكسي بيشاور على اللي بيصححه.
- القيدين الأولين بيتكتبوا جوّه **نفس transaction** التسليم: مفيش تسليم من غير قيود، ولا قيود
  لتسليم مش موجود.
- أي قيد مش متوازن بيترفض قبل ما يتكتب، والفحص موجود في `ledger.rules.js` ومتغطي باختبارات
  من غير داتابيز.

### العمولة

- النسبة **basis points** لكل بائع (`500` = 5%)، وليها تاريخ سريان: النسبة السارية هي أحدث واحدة
  بدأت. مفيش تعديل على نسبة قديمة، النسبة الجديدة صف جديد.
- لو البائع مالوش نسبة، بياخد `COMMISSION_DEFAULT_RATE_BPS` من الـ env.
- النسبة والأساس والمبلغ بيتحفظوا على `Seller Order` **وقت الـ Checkout**. تغيير النسبة بعد كده
  مش بيغيّر طلب اتعمل.
- الأساس قيمة المنتجات من غير الشحن (OPEN-02)، والتقريب مرة واحدة عند الحساب.

### التحصيل والمطابقة

```
POST /api/v1/seller/orders/:id/remittance   { reference, amount?, remittedAt? }
POST /api/v1/admin/remittances/:id/reconcile
POST /api/v1/admin/remittances/:id/dispute
```

- البائع بيسجل إن شركة الشحن حوّلت له، بالمبلغ والتاريخ والمرجع، وحالة الفلوس تبقى `remitted`.
- الأدمن يطابق فتبقى `reconciled`، أو يفتح نزاع فتبقى `disputed`.
- المبلغ لازم يساوي اللي اتحصّل: الفرق نزاع، مش تعديل صامت.
- `GET /api/v1/seller/ledger` بيوري البائع نسبته، وقيوده، والمستحق عليه من القيود نفسها.

| Method | Path                                       | إيه اللي بيعمله                               |
| ------ | ------------------------------------------ | --------------------------------------------- |
| POST   | `/api/v1/admin/commission-rates`           | نسبة لبائع بتاريخ سريان                       |
| GET    | `/api/v1/admin/commission-rates/:sellerId` | تاريخ نسب البائع                              |
| POST   | `/api/v1/admin/commission-payments`        | تسجيل تحويل عمولة من البائع                   |
| GET    | `/api/v1/admin/ledger`                     | القيود (فلترة بالبائع والنوع)                 |
| GET    | `/api/v1/admin/ledger/summary`             | أرصدة كل حساب + فحص التوازن                   |
| GET    | `/api/v1/admin/ledger/reconciliation`      | مطابقة الفترة: حركة القيود والطلبات بين يومين |
| POST   | `/api/v1/admin/ledger/:id/reverse`         | قيد عكسي بسبب                                 |
| PUT    | `/api/v1/seller/store/shipping-companies`  | شركات الشحن اللي المتجر بيشتغل معاها          |

شركات الشحن: البائع بيسجل أسماء شركاته ونمط رابط التتبع (`https://track.example/{tracking}`)،
ولما بيشحن بيختار واحدة منهم، والسيرفر بيبني `trackingUrl` من النمط. متجر مالوش قائمة بيشحن
بأي اسم؛ متجر عنده قائمة مش بيشحن بغيرها.

---

### الاسترجاع والرد

العميل بيفتح استرجاع على طلب **اتسلّم** خلال **١٤ يوم** من الاستلام (م.٤٠ من قانون حماية
المستهلك ١٨١ لسنة ٢٠١٨). طلب واحد لكل `Seller Order`، والسبب بيفرّق في حاجة واحدة: مين بيدفع
الشحن العكسي — «تغيير رأي» العميل، و«عيب / منتج غلط / مش زي الوصف» البائع (OPEN-06).

المسار: `requested` ← البائع يوافق (`approved`) أو يرفض (`rejected`) ← العميل يعترض
(`escalated`) ← الأدمن يقرر وقراره نهائي (OPEN-05). بعد الموافقة البائع بيسجّل إنه رد الفلوس
(`refund_recorded`) ← الأدمن يشوف الإثبات فيوافق (`refunded`) أو يرجّعها للبائع تاني.

**قاعدة الفلوس:** التسجيل لوحده مش بيعمل قيد. القيود بتتعمل لحظة موافقة الأدمن على الإثبات:
**قيدين عكسيين** في نفس الـ transaction — واحد بيقابل قيد التحصيل بنفس المبلغ (مدين
`seller_payable` / دائن `cod_in_transit`)، والتاني بيقابل قيد العمولة (مدين
`commission_revenue` / دائن `commission_receivable`) بنصيب المبلغ اللي رجع. رد كامل بيرجّع
العمولة كلها فصافي موقف البائع بيبقى صفر بالظبط، ورد جزئي بيرجّع نصيبه المحسوب من نسبة
المبلغ المرتجع لللي اتحصّل. المنصة مابتاخدش حاجة على بيع اترد. والـ ledger ما بيتعدّلش ولا
بيتمسح. الرد ما يزيدش عن اللي اتحصّل فعلًا، ومفيش رد تاني لنفس الطلب، وطلب ما اتحصّلش عليه
حاجة ما يتعملهوش رد.

| Method | Path                                      | إيه اللي بيعمله                                              |
| ------ | ----------------------------------------- | ------------------------------------------------------------ |
| POST   | `/api/v1/returns`                         | العميل يفتح استرجاع `{ sellerOrderId, reason, note? }`       |
| GET    | `/api/v1/returns`                         | استرجاعاتي                                                   |
| GET    | `/api/v1/returns/:id`                     | استرجاع واحد بالـ history                                    |
| POST   | `/api/v1/returns/:id/escalate`            | اعتراض على رفض البائع                                        |
| GET    | `/api/v1/seller/returns`                  | استرجاعات متجري                                              |
| POST   | `/api/v1/seller/returns/:id/decision`     | `{ decision: approve \| reject, note? }`                     |
| POST   | `/api/v1/seller/returns/:id/refund`       | `{ amount, method: cash \| wallet, reference?, proofNote? }` |
| GET    | `/api/v1/admin/returns`                   | كل الاسترجاعات                                               |
| POST   | `/api/v1/admin/returns/:id/decision`      | قرار الأدمن بعد الاعتراض                                     |
| POST   | `/api/v1/admin/returns/:id/refund/verify` | `{ approved, note? }` — يوافق على الإثبات ويقيّد              |

---

### المستحقات وأعمارها

الـ ledger بيوصف الواقع، لكن السؤال اليومي للبائع وللإدارة سؤال واحد: **فين فلوسي، وقد إيه، ومن إمتى**.
عشان كده في عرضين مبنيين على نفس `Seller Order` مش على جدول جديد:

| Method | Path                  | إيه اللي بيعمله                   |
| ------ | --------------------- | --------------------------------- |
| GET    | `/api/v1/seller/dues` | مستحقات البائع، طلب طلب، بأعمارها |
| GET    | `/api/v1/admin/dues`  | نفس الحساب لكل بائع + الإجمالي    |

العرض بيرجّع أربع خانات، وكل واحدة **مبلغ وعدد طلبات**:

| الخانة            | معناها                                                      |
| ----------------- | ----------------------------------------------------------- |
| `withCourier`     | كاش اتحصّل من العميل ولسه مع شركة الشحن                      |
| `disputed`        | نفس الفلوس بعد ما الإدارة لقيت مشكلة في تحويل البائع ادّعاه  |
| `claimedBySeller` | فلوس البائع قال إنه استلمها (بتتحسب، ومش بتتعمّر)            |
| `owedToSeller`    | `withCourier` + `disputed`: اللي لسه مطلوب من سلسلة التحصيل |

**العمر مش لوحده**: كل شريحة عمر جواها المبلغ وعدد الطلبات، لأن اللي بيجري ورا 200 جنيه
من 20 يوم مش زي اللي بيجري ورا 20 ألف من 3 أيام:

| الشريحة | بتحسب إيه                 |
| ------- | ------------------------- |
| `0-7`   | من يوم التحصيل لحد 7 أيام |
| `8-14`  | 8 إلى 14 يوم              |
| `15-30` | 15 إلى 30 يوم             |
| `31+`   | أكتر من 30 يوم            |

- العمر بيتحسب من `collectedAt` بتاع الطلب، والطلبات مرتبة من الأقدم للأول، و`oldest` بيرجّع
  أقدم طلب لوحده عشان الإدارة تعرف تبدأ منين.
- المبلغ الصافي بعد المرتجعات: القيود العكسية اللي على الطلب بتتخصم، والطلب اللي اترجّع بالكامل
  مستحقه صفر فمش بيعمّر أصلًا.
- الطلب اللي حالته `remitted` بيتحسب في `claimedBySeller` ومش بيدخل الشرائح: مش مطلوب من حد.
- القايمة بترجع أول 50 طلب؛ الإجماليات والشرائح دايمًا على كل الطلبات.

### مطابقة الفترة

```
GET /api/v1/admin/ledger/reconciliation?from=2026-12-01&to=2026-12-07
```

تقرير للفترة من غير أي كتابة: بيقرا القيود نفسها ويجمعها، فمستحيل يختلف مع الـ ledger.

- `from` و`to` أيام UTC، والاتنين **شاملين**: `to=2026-12-07` معناها لحد آخر اليوم ده، مش
  لأول ثانية فيه.
- `ledger.byType`: عدد ومبلغ كل نوع قيد في الفترة.
- `ledger.accounts`: حركة كل حساب (مدين / دائن / الصافي) في الفترة.
- `ledger.totals`: مجموع المدين ومجموع الدائن و`balanced` للفترة نفسها.
- `ledger.returned`: اللي رجع، مقسوم بين اللي اترد للعميل (`toBuyers`) والعمولة اللي رجعت
  (`commission`) — كل قيد عكسي بيتحسب على أساس القيد اللي عكسه، مش على أساس اسمه.
- `orders`: عدد الطلبات اللي اتعملت في الفترة، وتوزيعها على الحالات، واللي اتحصّل منها
  (عدد ومبلغ).

## 12. الترويج: كروت العروض وأرفف العروض

حاجتين مختلفتين خالص:

- **كارت عرض (`Promo`)** — كارت بيتحط في مكانين: شريط في الصفحة الرئيسية (`rail`)، أو مكان
  العروض (`merch`). الكارت بيحمل عنوان وكيكر وصورة و`tone` و`order`، وممكن يحمل `offer`
  (label + value) و`target` (قسم، أو بحث، أو لينك خارجي).
- **رف عروض (`DealBlock`)** — سطر منتجات بيتحسب لحظة القراءة: إما قاعدة (`query`: قسم، متجر،
  أقل نسبة خصم، ترتيب، عدد) أو قائمة منتجات مختارة (`curated`). الرف بياخد `startsAt`/`endsAt`
  و`isActive` و`order`.

### اللي الزائر بيقراه

| Method | المسار                          | الوصف                                          |
| ------ | ------------------------------- | ---------------------------------------------- |
| GET    | `/api/v1/promos?placement=rail` | كروت مكان واحد، اللايف بس، مرتبة بـ `order`    |
| GET    | `/api/v1/merch`                 | الأرفف اللايف، كل رف محسوب على الكتالوج الحالي |

القراءة العامة **بتحسب النافذة الزمنية على السيرفر**: كارت أو رف بره نافذته أو مقفول مش
بيتبعت أصلاً، فالواجهة مش مضطرة تخفي حاجة ولا تعرض حاجة ميتة. والرد العام مش فيه `isActive`
ولا تواريخ النافذة، لأن الزائر مالوش دعوة بيهم.

### الأدمن

كلها محتاجة توكن بحساب `admin` (`requireAuth` + `requirePermission` بصلاحية الـ merch)، وكل
كتابة بتسجل في سجل التدقيق (`promo.create`, `promo.update`, `promo.set_active`, `promo.reorder`
ونفس الأسماء لـ `dealBlock.*`):

| Method | المسار                                  | الوصف                                                             |
| ------ | --------------------------------------- | ----------------------------------------------------------------- |
| GET    | `/api/v1/admin/promos`                  | كل الكروت، **بما فيها المقفولة**، مرتبة بـ `placement` ثم `order` |
| POST   | `/api/v1/admin/promos`                  | كارت جديد                                                         |
| PATCH  | `/api/v1/admin/promos/:id`              | تعديل جزئي، ورفض جسم فاضي                                         |
| POST   | `/api/v1/admin/promos/:id/active`       | تشغيل/إيقاف: `{ "isActive": false }`                              |
| POST   | `/api/v1/admin/promos/reorder`          | الترتيب: `{ "ids": ["...", "..."] }`                              |
| GET    | `/api/v1/admin/merch/blocks`            | كل الأرفف، بما فيها المقفولة                                      |
| POST   | `/api/v1/admin/merch/blocks`            | رف جديد                                                           |
| PATCH  | `/api/v1/admin/merch/blocks/:id`        | تعديل جزئي                                                        |
| POST   | `/api/v1/admin/merch/blocks/:id/active` | تشغيل/إيقاف                                                       |
| POST   | `/api/v1/admin/merch/blocks/reorder`    | الترتيب                                                           |

الرد الأدمن بيرجّع الصف كامل: `isActive`، `order`، `startsAt`، `endsAt`، والتواريخ — لأن
الأدمن اللي مش شايف الكارت المقفول مش هيعرف يشغّله تاني.

### قرارات مقصودة في الشريحة دي

- **مفيش `DELETE`.** الإيقاف بـ `isActive` بيمنع الظهور على الواجهة فوراً، ومش بيضيّع تاريخ
  الكارت ولا اللينكات اللي بتشاور عليه. الحذف الحقيقي مالوش استخدام في المرحلة دي.
- **الترتيب قائمة، مش حقل.** `reorder` بياخد الـ ids بالترتيب اللي الأدمن عايزه وبيحط `order`
  على رقم الموضع. لو فيه id مش موجود في المجموعة دي، الطلب بيترفض `422` وبالـ ids الغلط في
  الرد، ومفيش أي ترتيب بيتغير. ولو نفس الـ id جاي مرتين، نفس الرفض.
- **`target` بـ https بس.** أي `http` أو `javascript:` بيترفض `422` (فاليديشن + فاليديتور على
  الموديل)، عشان الحقل ده بيبقى `href` في المتصفح.
- **`minDiscountPercent` بيترفض مش بيتقصّ.** لو الأدمن كتب 300، الرد `422`، مش 90. القيمة
  المخزّنة هي اللي اتكتبت أو مفيش.
- **`promoId` بيرجع لرف موجود.** لو الـ id مش بتاع كارت، الطلب بيترفض `422` بدل ما الرف
  يتخزن بمُشير ميت ويطلع للعميل فاضي.

## 13. الأوامر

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

## 14. الاختبارات

```bash
npm test
```

الرن بيعمل الآتي: يشغّل MongoDB في الذاكرة كـ replica set واحد، يوصّل الموديلات، وبعد كل اختبار
بيفرّغ كل الـ collections. عشان كده الترتيب مش مهم والاختبارات مستقلة.

| الملف                                               | بيغطي إيه                                                                                                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/config.test.js`                         | رفض التشغيل على إعدادات ناقصة، القيم الافتراضية، متطلبات production                                                                         |
| `tests/unit/errors.test.js`                         | تحويل كل نوع خطأ لشكل واحد، وإخفاء تفاصيل الأخطاء غير المتوقعة                                                                              |
| `tests/unit/ownership.test.js`                      | `isOwner` / `assertOwnership` / `requireOwnership`                                                                                          |
| `tests/unit/auth.tokens.test.js`                    | توقيع وتحقّق التوكنات، صيغة الـ refresh، المقارنة الآمنة                                                                                     |
| `tests/integration/health.test.js`                  | `/health` مع وبدون transactions                                                                                                             |
| `tests/integration/auth.register.test.js`           | إنشاء حساب لكل دور، منع `admin`، تكرار الإيميل، تشويه المدخلات                                                                              |
| `tests/integration/auth.login.test.js`              | دخول، كلمة مرور غلط، نفس الرد لإيميل مش موجود                                                                                               |
| `tests/integration/auth.refresh.test.js`            | الدوران، كشف إعادة الاستخدام وإلغاء السلسلة، الانتهاء، التلاعب                                                                              |
| `tests/integration/auth.logout.test.js`             | إلغاء الجلسة، مسح الكوكي، الجلسات التانية بتفضل شغالة                                                                                       |
| `tests/integration/auth.password.test.js`           | رابط الإعادة، استخدام مرة واحدة، الانتهاء، تغيير كلمة المرور                                                                                |
| `tests/integration/rbac.test.js`                    | مصفوفة الأدوار كاملة، التوكن المنتهي/التالف، الملكية                                                                                        |
| `tests/integration/guards.test.js`                  | كل مسار محتاج توكن بيرد `401` من غيره، وكل مسار بائع بيعلن دوره ويرفض العميل والأدمن                                                       |
| `tests/integration/audit.test.js`                   | كل استثناء أدمن بيتسجل، والملاك العاديين ما بيسجلوش، والقيود مش بتتعدل                                                                      |
| `tests/integration/rate-limit.test.js`              | الحظر بعد الحد، وبودجت `refresh` المستقلة                                                                                                   |
| `tests/unit/seller.states.test.js`                  | كل انتقال مسموح وممنوع في آلة حالة الطلب والمتجر                                                                                            |
| `tests/integration/auth.email-verification.test.js` | إرسال الرابط، استخدامه مرة واحدة، الانتهاء، إعادة الإرسال                                                                                   |
| `tests/integration/seller.application.test.js`      | التقديم، منع التقديم المكرر، التعديل، بوابة تأكيد الإيميل                                                                                   |
| `tests/integration/seller.approval.test.js`         | الموافقة/الرفض/طلب المعلومات، وقيد التدقيق لكل واحدة                                                                                        |
| `tests/integration/seller.store.test.js`            | تعديل المتجر، الإيقاف والرجوع، التعليق ورفعه                                                                                                |
| `tests/unit/product.rules.test.js`                  | كل قاعدة من قواعد النشر لوحدها                                                                                                              |
| `tests/integration/category.test.js`                | بناء الشجرة، حد المستويات، النقل وإعادة كتابة المسار، الحذف، التدقيق                                                                        |
| `tests/integration/product.catalog.test.js`         | الإنشاء، قواعد النشر، الظهور في الكتالوج، الفلاتر، تعليق المتجر                                                                             |
| `tests/integration/product.admin.test.js`           | الإخفاء بسبب، قفل المنتج على البائع، رفع الإخفاء، التدقيق                                                                                   |
| `tests/integration/inventory.test.js`               | رصيد افتتاحي، تغييرات، منع التعديل، حذف آخر variant                                                                                         |
| `tests/unit/order.states.test.js`                   | آلة حالة الطلب لكل دور، الحالة المحسوبة للـ parent، الحالة المالية منفصلة                                                                   |
| `tests/integration/cart.test.js`                    | سلة بلا أسعار مخزنة، تجميع نفس الـ variant، حد المخزون، عزل السلال                                                                          |
| `tests/integration/address.test.js`                 | العنوان الافتراضي، توحيد رقم الموبايل، المحافظة، الـ 404، حد ١٥ عنوان                                                                       |
| `tests/integration/order.checkout.test.js`          | طلب من بائعین، إعادة قراءة السعر، الـ snapshot، الشحن، الـ idempotency، آخر قطعة، تسابق نفس المفتاح                                         |
| `tests/integration/order.lifecycle.test.js`         | مسار COD كامل، رقم التتبع، مبلغ التحصيل، الإلغاء وإرجاع المخزون، الحالة المحسوبة، تدقيق الأدمن، شركات الشحن ورابط التتبع                    |
| `tests/integration/order.brief-fields.test.js`      | `_id` لكل سطر، `unitPriceMinor`/`discountMinor` منفصلين، `taxMinor` صفر، مدة التوصيل في الـ quote وعلى الطلب، والبائع بيلغي في `pending` بس |
| `tests/integration/store.shipping-settings.test.js` | مدة التوصيل وشركة الشحن الافتراضية: الحفظ، رفض شركة مش مسجلة، والمسح لما الشركة تتشال من القائمة                                            |
| `tests/unit/ledger.rules.test.js`                   | قواعد القيد: حسابين، مدين = دائن، أعداد صحيحة، وحساب العمولة والتقريب                                                                       |
| `tests/integration/ledger.test.js`                  | تثبيت النسبة وقت الـ Checkout، القيود عند التسليم، التحويل والمطابقة والنزاع، سداد العمولة، القيد العكسي، منع التعديل والحذف                |
| `tests/integration/merch.test.js`                   | الكروت اللايف لمكان واحد، إخفاء المنتهي والمقفول، اللينك https بس، نافذة الرف                                                               |
| `tests/integration/merch.admin.test.js`             | القائمة بالمقفول، الإنشاء والتعديل والإيقاف، الترتيب ورفض id غريب، رفض 300 بدل تقصيها، 403 لتوكن بائع على كل مسار                           |

---

## 15. قرارات متعمدة (مش نسيان)

1. **السيرفر بيرفض يشتغل بدون replica set** — إلا لو حطيت `MONGODB_ALLOW_STANDALONE=true`
   بنفسك. الافتراضي الآمن هو إنه يقف ويقول السبب.
2. **`admin` مبيتسجلش من الـ API** — بيتعمل بسكربت `create-admin`. الحساب اللي بيشوف كل حاجة
   مش المفروض حد يقدر يعمله بنفسه.
3. **تغيير كلمة المرور بيسيب الجهاز اللي غيّرها شغال** — logout لكل الأجهزة التانية، لكن
   مش للجهاز اللي معاه الكوكي الحالي؛ غير كده المستخدم هيتطرد من الجهاز اللي بيده.
4. **الـ refresh cookie مساره `/api/v1/auth` بس** — بيتبعت مع مسارات التوكن فقط، مش مع كل طلب.
   و`SameSite=Lax` بيمنع أي موقع تاني يبعته في POST.
5. **تأكيد الإيميل إجباري للبائع بس** — قبل التقديم على البيع. العميل مش مطالب يتأكد عشان
   يشتري: كل خطوة إضافية قبل الشراء بتقلل الطلبات، والـ COD مش محتاج إيميل متأكد.
6. **Redis كاش للقراءة بس، مش تبعية** — المتجر العام (الرفوف، النافذة، الشريط، الاستريت، رايل
   العروض) بيقرأ من Upstash عبر REST، بـ TTL 30 ثانية وdeadline 200ms؛ لو الكاش وقع أو مش
   متظبط، القراءة بتروح للقاعدة زي الأول، ومفيش طلب بيفشل عشانه. وأي حفظ من الأدمن بيمسح البادئة
   كلها بدل ما يخمّن أنهي قراءة اتغيّرت. العدّاد (rate limit) لسه في ذاكرة النسخة، فحدوده لكل
   نسخة لوحدها لحد ما يبقى فيه أكتر من نسخة واحدة.
7. **Cloudinary بيوقّع الرفع، ومش بيلمس الصور** — السيرفر بيوقّع رفع مباشر من المتصفح وبيخزّن
   الـ public id والرابط؛ البايتات مش بتعدّي على الـ API أصلاً. واختياري عند التشغيل: من غير
   المفاتيح السيرفر بيشتغل عادي، ومسار التوقيع بس بيرد `503` بدل ما يوعد بحاجة مش شغالة.
8. **الوثيقة بتتولد من الكود، ومقفولة في الإنتاج افتراضيًا** — ملف OpenAPI مكتوب بإيد بيتفرّق
   عن الـ routes من أول تعديل، فالتوثيق بيتبني من الراوترات نفسها وقت الطلب، والاختبار بيفشل لو
   مسار بقى من غير توثيق أو توثيق بقى من غير مسار. وSwagger UI هي الصفحة الوحيدة في المشروع
   اللي محتاجة scripts، فخدت سياسة CSP لوحدها بدل ما نوسّع سياسة الـ API. والقفل في الإنتاج
   مقصود: الوثيقة خريطة للسطح، مش حاجة الزائر محتاجها.
9. **`auditLogs` موجودة من S1** — مش من S2، لأن استثناء الأدمن في فحص الملكية لازم يتسجل
   من أول لحظة. القيود append-only على مستوى الموديل، والتصحيح بقيد جديد مش بتعديل القديم.
10. **مسارات الأدمن بتطلب صلاحية مش دور** — كل مسار بيقول محتاج إيه (`admin.orders:read` مثلًا)،
    وخريطة الدور ← الصلاحيات كلها في ملف واحد، فدور `Support` في Phase 2 بيبقى سطر واحد في
    الخريطة. والحساب الواحد يقدر ياخد صلاحية زيادة على دوره (قائمة `permissions` على المستخدم)،
    لكن أي اسم مش في الكتالوج بيتجاهل: صلاحية مكتوبة في القاعدة بإيد مش بتتحوّل لصلاحية شغالة.
11. **اللوجز بالإنجليزي، لكن رسائل الأخطاء اللي بتوصل للمستخدم** بتتبني في الواجهة من الـ `code`
    مش من الـ `message`، فمافيش مشكلة ترجمة في الـ API.
12. **حالة الطلب وحالة المتجر حقلين منفصلين** — عشان تعليق متجر ما يضيّعش تاريخ الموافقة،
    والموافقة الجديدة ما تكتبش فوق قرار قديم.
13. **الطلب نهائي بعد الموافقة أو الرفض** — بيانات التحصيل اللي بتتغير بعد الموافقة من غير
    مراجعة معناها إن الموافقة بقت على حد تاني.
14. **البائع بيوقف متجره بنفسه، ومش بيرفع التعليق بنفسه** — التعليق قرار إداري، والفرق ده
    مكتوب في جدول الانتقالات مش في شرط جوه controller.
15. **`slug` المتجر من الاسم اللاتيني، وإلا `store-xxxxxx` عشوائي** — الأسماء العربية بتطلع
    slug فاضي، والـ slug لازم يبقى فريد وقابل للاستخدام في الرابط من أول يوم.
16. **رقم حساب التحصيل متشفر في القاعدة** — AES-256-GCM بمفتاح إجباري من الـ env، ومفيش
    fallback لنص صريح لو المفتاح ناقص (السيرفر بيقف). البائع بيشوف آخر ٤ أرقام بس، والأدمن
    هو اللي بيشوف الرقم كامل.
17. **الـ variant هو اللي بيتباع، والمنتج غلاف** — السعر والمخزون والـ SKU على الـ variant،
    عشان منتج بمقاسين يبقى منتج واحد بترتيبين، مش منتجين.
18. **الفلوس أعداد صحيحة بالقروش** — مفيش `float` في أي مكان، ومفيش تحويل لعملة تانية.
19. **المنتج المخفي مقفول على البائع** — إخفاء الأدمن قرار نهائي لحد ما الأدمن يرفعه، زي
    تعليق المتجر بالظبط، وبنفس السبب.
20. **النشر مباشر بدون موافقة** — زي ما الـ brief حدد؛ الجودة مضمونة بقواعد النشر، مش بطابور
    مراجعة، والأدمن بيخفي لو حصلت مشكلة.
21. **Cloudinary اختياري عند التشغيل** — السيرفر بيقف بس على الـ payout key، مش على مفاتيح
    Cloudinary، عشان أي حد يقدر يشغل المشروع من غير حساب Cloudinary؛ مسار الرفع بس بيرجع 503.
22. **حالة الـ `Parent Order` مش متخزنة** — محسوبة من الأجزاء كل قراءة، فمستحيل تتناقض معاها.
    اللي بيتخزن هو الإجماليات والحالة المالية، وبيتحدثوا في نفس الـ transaction مع كل انتقال.
23. **الـ `Idempotency-Key` إجباري مش اختياري** — checkout من غير مفتاح هو checkout ممكن يعمل
    طلبين لسلة واحدة، والمفتاح الاختياري بيبقى مفتاح ماحدش بيبعته.
24. **مبلغ التحصيل لازم يساوي الإجمالي** — الـ COD بيحصّل الإجمالي. الفرق نزاع مالي، والنزاع
    مكانه الـ ledger بقيد، مش تخمين في الـ API.
25. **`delivery_failed` مش بيرجّع المخزون** — الشحنة لسه بره المتجر، والرجوع بيحصل على
    `returned`. الرجوع على الفشل كان هيعدّ نفس الوحدات مرتين.
26. **الإلغاء الجزئي مسموح** — لو جزء اتشحن وجزء لسه، العميل بيلغي اللي لسه والباقي بيكمل.
    منع الإلغاء كله كان هيمنع حاجة ممكنة عشان حاجة تانية مش ممكنة.
27. **البائع بيشوف رقم الـ `Parent Order` بس** — محتاج رقم للدعم، ومش محتاج يعرف باقي السلة
    ولا إجمالي مش حقه.
28. **الطلب الملغي بالكامل إجماليه صفر** — الإجمالي بيوصف اللي لسه جاي، وكل جزء بيحتفظ بإجماليه
    في سجله هو، فالتاريخ مش ضايع.
29. **قائمة شركات الشحن عند البائع** — البائع بيسجل أسماء شركاته ونمط رابط التتبع، وبيختار
    منها وقت الشحن. متجر مالوش قائمة لسه يقدر يشحن بأي اسم (عشان محدش يتقفل)، ومتجر عنده قائمة
    مش بيشحن بغيرها.
30. **الفلوس مابتعديش على المنصة** — شركة الشحن بتحوّل للبائع، والمنصة بتسجّل عمولتها مديونية
    والبائع بيسددها بتحويل منفصل تسجله الإدارة (OPEN-01). الـ ledger بيوصف ده، مش بيخترع خزنة.
31. **النسبة والتاريخ مش بيتعدلوا** — نسبة جديدة صف جديد بتاريخ سريان، والنسبة السارية وقت
    الـ Checkout بتتحفظ على الطلب. تعديل نسبة قديمة كان هيغيّر حساب طلبات اتعملت.
32. **سداد العمولة على مستوى البائع مش الطلب** — تحويل واحد بيغطي كذا طلب؛ التوزيع على الطلبات
    (allocation) بيضيف تعقيد من غير سؤال بيحتاجه حد دلوقتي، والرصيد هو اللي بيتابع.
33. **مبلغ التحويل لازم يساوي التحصيل** — الفرق نزاع بيتفتح بقرار أدمن، مش تعديل صامت على رقم.
34. **القيد المزدوج مش زينة** — كل قيد بيتفحص قبل ما يتكتب (حسابين، مدين = دائن، قروش صحيحة)،
    والفحص في `ledger.rules.js` ومتغطي من غير داتابيز. التصحيح بقيد عكسي مش بتعديل.

---

## 16. التقييم والإشعارات ورأي العميل

### تقييم الطلب

- التقييم على **الطلب** نفسه، مش على صنف: تقييم واحد (١–٥) وتعليق واحد لكل طلب، من العميل
  صاحب الطلب بس، وبعد ما الطلب يوصل `delivered`.
- فهرس فريد `{customer, order}` بيمنع تقييمين لنفس الطلب على مستوى الداتابيز، مش في الكود بس.
- التعديل لصاحب التقييم، والتقييم المخفي (`hidden`) مش بيتعدل.
- الاسم بيتقنّع في أي رد عام (`publicName`)، والرد الخاص بصاحبه بيجيب الاسم كامل.
- تفاصيل الطلب بترجع معاها `review` و`reviewable`، والقائمة بترجع `reviewed` — الشاشة
  بتعرف تعرض «مستني تقييمك» من غير طلب تاني.

| Method | Path                  | الوظيفة                                        |
| ------ | --------------------- | ---------------------------------------------- |
| POST   | `/api/v1/reviews`     | `{ orderId, rating, comment }` — تقييم طلب وصل |
| PATCH  | `/api/v1/reviews/:id` | `{ rating?, comment? }` — صاحب التقييم بس      |

### إشعارات حالة الطلب

- صف الإشعار بيتكتب **جوه** transaction الطلب، والإيميل بيتبعت بعد الـ commit. فشل الإيميل
  بيتسجل على الصف (`email: failed` + `emailError`) ومش بيرجّع الطلب ولا بيلغيه.
- السلسلة اللي بتوصل للعميل: `pending` ← `confirmed` ← `processing` ← `shipped` ← `delivered`،
  ومعاها `cancelled` و`delivery_failed`، وأحداث الشحنة (`picked_up`، `in_transit`،
  `out_for_delivery`، `delivered`، `delivery_failed`، `returned_to_sender`).
- كل إشعار بيشاور على `sellerOrder` و`store`، والنص العربي في `notification.copy.js`: السيرفر
  بيبعت الكود والبيانات، والجملة في مكان واحد في الواجهة.

| Method | Path                                 | الوظيفة                    |
| ------ | ------------------------------------ | -------------------------- |
| GET    | `/api/v1/notifications`              | إشعاراتي (`page`، `limit`) |
| GET    | `/api/v1/notifications/unread-count` | عدد اللي لسه ما اتقريش     |
| POST   | `/api/v1/notifications/read-all`     | علّم الكل مقروء             |
| POST   | `/api/v1/notifications/:id/read`     | علّم واحد مقروء             |

### رأي العميل في دكان

- `POST /api/v1/feedback` بـ `{ type, message, page?, email? }`، و`type` من
  `suggestion | complaint | bug | other`، والرسالة ١٠–٢٠٠٠ حرف.
- داخل بحساب؟ الإيميل بياخده من الحساب ومش بيتقري من الـ body. زائر؟ الإيميل مطلوب.
- Rate limit خاص بالفورم (١٠ في الدقيقة افتراضيًا) عشان ميبقاش باب سبام.
- الموديل جاهز للمراجعة (`status: new | read | resolved`، `adminNote`، `handledBy`)،
  وشاشات البائع والأدمن لسه.

---

## 17. اللي مش موجود عن قصد

- أي كود واجهة (React / Tailwind / أي component). الهوية البصرية الأول.
- الـ 2FA، وتأكيد الإيميل للعميل (موجود للبائع بس).
- بحث نصي مفهرس (دلوقتي regex)، ومفضلة.
- شاشات البائع والأدمن للتقييمات (مراجعة/إخفاء) وللإشعارات وللفيدباك — الموديلات جاهزة،
  الشاشات لسه.
- استئناف بعد رفض طلب البيع (الرفض نهائي دلوقتي).
- الدفع الإلكتروني، الكوبونات، التقارير — Phase 2/3 في الـ brief.
- رد الأموال (OPEN-04: مفيش رد في Phase 1). الـ ledger بيدعم القيد العكسي، لكن مسار الرد نفسه
  (إثبات، موافقة، رد للعميل) مش موجود.
- تحويلات آلية للفلوس (payouts) أو تكامل مع بوابة دفع.
- توزيع سداد العمولة على الطلبات، وتقرير عمولة شهري. الرصيد موجود، التقرير لسه.
- أي تكامل مع شركات الشحن (المرحلة الأولى يدوي).
