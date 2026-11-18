# تقرير التعديل

تاريخ التقرير: 2026-11-18

## ما تغيّر

### 1. معاينة الغرفة ثلاثية الأبعاد

- أضيفت حزمة Three.js إلى chunk عميل lazy لا يُحمّل إلا عند فتح الاستوديو.
- المعاينة تستخدم صورة الـvariant المحدد أولاً، ثم cutout الناتج من PhotoRoom، ثم صورة المنتج الأساسية، ولا تستخدم fallback ثابتاً لكل المنتجات.
- استبدل الصندوق المسطح بقالب GLB شفاف صغير (`public/models/rug-template.glb`) فيه سطح مزود بخامة المنتج وحافة مرفوعة، مع fallback إجرائي عند فشل تحميل الملف.
- أضيف قص تلقائي للحواف الشفافة، وخامة alpha صحيحة، وخريطة normal خفيفة تعطي إحساس الوبر، وتطبيق فعلي للدوران على كائن Three.js.
- أضيفت أبعاد حقيقية للمقاس، وتحريك، وتدوير، وتكبير، وإمالة كاميرا، وإعادة ضبط، وإضاءة دافئة وظل تماس، مع fallback ثنائي الأبعاد عند غياب WebGL.
- بقيت وظائف الحفظ والمشاركة وQR، وأصبح زر التشغيل glassy بعلامة cube وبعنوان `جرّب في غرفتك 3D`.
- لم أضف AR لأن تحويل كل صورة منتج إلى GLB كامل وقت التشغيل يحتاج pipeline 3D/خدمة توليد منفصلة. القالب الحالي يعالج شكل السجادة والخامة في المتصفح، ويستقبل صورة كل منتج دون تحميل 3D ثقيل أولي.

### 5. الفيديو المرفق

- أضيف فيديو Downloads الأخير بحجم 13,061,423 بايت (نحو 12.4 MiB) إلى `public/media/hero-latest.mp4` مع poster صغير.
- يُستخدم فيديو الإعداد من لوحة الإدارة إذا كان موجوداً؛ وإلا تستخدم الصفحة هذا الملف المحلي كـfallback. التحميل يبقى lazy/يدوياً على الهاتف لتجنب سحب 12.4 MB من أول زيارة.

### 2. الأدلة و404

- أصلحت حدّ route الديناميكي للأدلة وأضفت اختباراً يمر على كل slug منشور.
- أضفت صفحة 404 عربية فيها بحث وروابط شائعة وواتساب.

### 3. الخط والصفحة الرئيسية

- أضيف `IBM Plex Sans Arabic` للواجهة و`Noto Kufi Arabic` للعناوين عبر `next/font`، بوزنين لكل عائلة وبـ subsets عربية ولاتينية.
- أزيلت overrides القديمة لـ Arial/Tahoma/Helvetica من CSS storefront، وأضيف line-height عربي 1.7 وtabular numerals للأسعار.
- وُسّط نص الـhero وعناوين أقسام الصفحة الرئيسية وشريط الثقة ضمن homepage scope فقط.

### 4. نتائج الزحف

- منع عنصر فيديو فارغ من إنتاج خطأ `Unable to play media` عند عدم إعداد فيديو.
- فعّلت `APP_URL` في إعدادات Cloudflare لتشغيل مسار الصور responsive الموجود مسبقاً عبر Cloudflare Image Transform.
- رفعت namespace للـedge HTML cache لإخلاء صفحات عامة قديمة بعد التعديلات.
- التفاصيل الكاملة في [CRAWL_REPORT.md](./CRAWL_REPORT.md).
- نُشر الإصدار النهائي إلى `atabeh.ps` و`www.atabeh.ps` تحت Cloudflare version `8e6e5989-dfb1-4373-a7e2-2a8278f5614c`.

## القياسات

- `npm run lint`: ناجح؛ بقيت تحذيرات `<img>` قديمة في صفحات الإدارة/المكونات الموجودة مسبقاً، دون أخطاء lint جديدة.
- `node --test tests/*.test.mjs`: ناجح، مع 70 اختباراً بعد إضافة اختبار أولوية variant، وجود قالب GLB، وخامة alpha.
- `npm run build`: ناجح.
- تم تحليل GLB محلياً وحياً عبر `GLTFLoader`؛ ظهر meshان باسم `RugTop` و`RugEdge`، وأعيد نشر binary المصحح بعد اكتشاف خطأ accessor أثناء الفحص.
- من build الحالي: الصفحة الرئيسية 115 kB First Load JS، المتجر 116 kB، المنتج 133 kB، والـshared JS نحو 103 kB. Three.js ليس ضمن الـshared initial chunk؛ يبقى lazy.
- Lighthouse mobile على production بعد النشر: Performance **75**، Accessibility **100**، SEO **100**، LCP **5.05s**، CLS **0**، وحجم النقل الكلي نحو **912 KB**. تشغيل warm آخر تراوح بين 75 و85 Performance بسبب اختلاف حالة edge cache؛ الرقم المسجل هنا هو التشغيل النهائي البارد. الأداء أقل من هدف 90 بسبب CSS blocking، صورة hero/صور المحتوى، وحقن Cloudflare Web Analytics؛ هذه تحتاج pass أداء مستقل حتى لا يتحول التعديل إلى إعادة تصميم.
- لقطات QA النهائية: [390px](../design-qa/crawl/after-390.png) و[1440px](../design-qa/crawl/after-1440.png)، مع baseline قبل التعديل في [before-390.png](../design-qa/crawl/before-390.png) و[before-1440.png](../design-qa/crawl/before-1440.png).

## الافتراضات والحدود

- حافظت على admin logic وcheckout pricing وauth وDB schema كما طلبت.
- customer-only routes مثل login/register/cart/checkout لم تُحوّل إلى صفحات SEO ولم تُعدّل سلوكياً.
- الاختبار الحي قبل النشر وجد أن صفحات الأدلة 404 لأن production كان على إصدار/كاش قديم؛ بعد النشر النهائي تحققت slugs الثلاثة بحالة 200، وتحققت صفحة 404 العربية عبر المتصفح.

## متابعة Edit Mode — 2026-11-18

### 5. الحركة والبطاقات

- أضيفت `motion` عبر `LazyMotion` و`domAnimation` فقط: reveal مرة واحدة أثناء التمرير، count-up للأسعار، وtilt خفيف لبطاقات المنتجات.
- أضيف زر 3D موحّد 44px على البطاقات مع SVG cube، يعمل باللمس ولوحة المفاتيح، ويوقف الحركة عند `prefers-reduced-motion`.
- لم أضف Lenis أو حركات drawer إضافية حتى لا تزيد JavaScript أو تضر Lighthouse.
- حجم Motion المقاس: 115,898 بايت raw / 38,914 بايت gzip. Three.js يبقى lazy ولا يدخل shared initial chunk.

### 6. اللغة

- أضيفت dictionaries متطابقة في `messages/ar.json` و`messages/en.json` واختبار parity لها.
- العربية هي الافتراضية؛ الإنجليزية عبر `/en` و`/en/shop` و`/en/product/[slug]`. لا يوجد auto-redirect للزواحف، والمفتاح يحفظ الاختيار في cookie.
- أضيفت hreflang/canonical للصفحة الرئيسية، sitemap للصفحات الإنجليزية، وواجهة اختيار اللغة.
- بقيت أسماء المنتجات والتصنيفات كما هي من بيانات المتجر الحالية؛ لم أضف حقولاً أو تغييرات admin لأن هذا الـpass منع تعديل schema وadmin data.

### القياسات النهائية لهذا الـpass

- `npm run lint`: ناجح مع تحذيرات `<img>` قديمة موجودة في admin/مكونات سابقة.
- `npm run build`: ناجح. `/` = 157 kB، `/shop` = 157 kB، `/product/[slug]` = 174 kB، `/en/[[...slug]]` = 175 kB، والـshared = 103 kB First Load JS.
- `node --test tests/*.test.mjs`: ناجح، 71 اختباراً.
- آخر Lighthouse موثّق من production قبل إضافة طبقة اللغة: Performance 75 (بارد، warm 75–85)، Accessibility 100، SEO 100، LCP 5.05s، CLS 0. لم أعدّل هذه الأرقام أو أزعم إعادة قياس بعد هذا الـpass.
- AR غير مضاف: لا يوجد pipeline موثوق لتوليد GLB خاص بكل صورة وقت التشغيل؛ المعاينة الحالية تستخدم Three.js lazy مع bump/normal من صورة المنتج وfallback 2D.
