# CodePlay Teacher v2 — تقرير التسليم

## النشر الحالي

- الإنتاج: `https://vmi3256829.tail12d9a5.ts.net/` (Tailscale Funnel → `127.0.0.1:3002`).
- آخر commit تطبيقي: `52d7b8d`، ومنشور فوقه في شجرة العمل: إصلاحات طبقة قائمة عمرو، وسباق إدخالات `cin`، ولوحة النتيجة المختصرة (مع الإبقاء على `data-diagnostic-message`)، وحبّة الكود الموحّدة لكل محتوى بين backticks، ومساحة التمرير السفلية لبطاقة المعلم، وإبراز `.cm-teacher-error` الأوضح، ثم رسالة التشخيص المهيكلة (السطر — قبل / بعد / توجيه) دون الكود كاملاً، وتعديلات hidden النطاقية الدقيقة عبر `applyEdits` مع تدخل يقبل النطاقات فقط، ثم pilot «نموذج أولاً + أدوات تتحقق» (`MODEL_FIRST`).
- آخر نشر إنتاجي: 2026-12-18 23:23:23+01:00 (Deployment 17)، والحزمة المخدومة `assets/index-7Q6IhD1-.js` مطابقة لـ`dist/assets/index-7Q6IhD1-.js` (SHA-256 `3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`).
- المزود الفعلي: `deepseek` / `deepseek/deepseek-v4.1-flash-1214` عبر TokenRouter.
- الأعلام الأحد عشر في `config/flags.json`: كلها `on` (بما فيها `MODEL_FIRST` الجديد).
- قائمة الأخطاء المتبقية: `BLOCKERS.md`.
- القرارات: `DECISIONS.md`. التشغيل والتراجع: `RUNBOOK.md`. سجل النشر: `DEPLOY_LOG.md`.

## جدول البوابات G0–G8

| البوابة | الحالة | الأرقام الفعلية / الملاحظات |
|---|---|---|
| G0 | ✅ | 150 حالة ذهبية، خط أساس محفوظ: جذر صحيح 63.33%، unclassified 4.0%. الأعلام تعمل دون إعادة تشغيل عبر `FlagsStore`. لقطات المعلم 7/7. |
| G1 | ⚠️ جزئي | phantomLine1 = 0، و`cout >>` تشخيص واحد في الاختبارات. اختبار الطابور 100 متزامنBound + 20 متزامناً تحت 3 ثوانٍ ناجح على مستوى الخدمة؛ اختبار حمل HTTP حقيقي عبر Fastify لم يُنفذ. |
| G2 | ✅ | حالات صحيحة 25/25 دون تشخيص، hidden validClean 37/37، حالات التنصيص الكاذبة مغطاة بـLexer، والحالة المرجعية تُضاء `"عم"رو"` كاملة. |
| G3 | ✅ | Golden: 150/150 = 100% جذر صحيح، unclassified=0%، phantomLine1=0، forbidden=0، levelFailures=0. طفرات 3000: جذر 98.4%، unclassified 2.43%، fixOracle 98.25%. |
| G3b | ✅ (H1 ✅ / H3 ✅) | **live DeepSeek H1: 137/150 = 91.33% (≥90%)** بعد التقييم الكامل لـ150 حالة (`reports/live-hidden.json`)؛ deterministic-first يعطي 136/150 = 90.67% والنموذج أضاف حالة `runtime_02`. قبل التحسين: 124/150 = 82.7%. **H3 على 2000 طفرة: recall 99.60% (4482/4500) وprecision 99.67% (4482/4497) على 4500 span صالح** (الأصل في `reports/mutation-quality.json` تضمّن 3500 span غير صالح 43.75%؛ انظر قسم الطفرات أدناه). |
| G4 | ⚠️ جزئي | اختبارات التحقق: 7/7؛ اختبارات الإزالة والعد: 20/20؛ teacher core: 44/44؛ سيناريوهات الموافقة/الرفض والـghost في `learning-flow` ناجحة. مصفوفة 12.8 الكاملة بما فيها endLine عبر Director HTTP لم تُختبر كاملة. |
| G5 | ✅ | Runtime 10/10 وlogic 5/5 في golden؛ لا رسالة «السطر 1» لأخطاء التشغيل. |
| G6 | ⚠️ جزئي | DeepSeek-V4.1-Flash-1214 (`reports/model-eval.json`): modelVerified 90%، rootAccuracy 80%، literal 100%، fallback 10%، P95 6438ms. وHaiku (`reports/model-eval-haiku.json`): modelVerified 95%، rootAccuracy 90%، literal 90%، fallback 5%، P95 5754ms. كلاهما دون عتبات rootAccuracy 95% وP95 ≤4s (وliteral 100% لـHaiku). |
| G7 | ⚠️ جزئي | اختبارات redaction/prompt/privacy 3/3 ناجحة، وأزيلت `partialLine/parsedActions` من سجل Fastify. لا اختبار مسح شامل لكل ملفات السجلات الحية/سياسة الاحتفاظ. |
| G8 | ⚠️ جزئي | golden + mutation + model-eval + visual 7/7 + 50 محادثة في `REVIEW_QUEUE.md`؛ أحدث سجل Playwright كامل **195 passed** (21.5m، `/tmp/kilo/playwright-post-composite.log`) أُعيد بعد آخر تعديل `server/modelFirstDiagnosis.ts` وعلى بناء طازج (e2e بـ`MODEL_FIRST=off` و`AI_MOCK=true`)، و`npm test` **615/615 (60 ملفاً)** يغطي منطق model-first؛ الحالة المركبة الإنتاجية أصبحت `model_first` بجولة 2 و5 خطوات/تعديلات بعد دمج deterministic supplement آمن. تبقى مراجعة الصور البشرية و50 محادثة يدوياً (بيئة النموذج لا تدعم إدخال الصور بصرياً). |

## قبل/بعد: الطفرات 2000 حسب k

**التشخيص الأولي (الهيكل القديم في `HEAD`):** 8000 span متوقع، منها **3500 span غير صالح (43.75%)** بسبب اختيار سطر عشوائي لا يطابق العملية (طفرة no-op)، أو انزياح أرقام الأسطر بعد عمليات `splice`، أو span لا يقابل عيباً فعلياً (مثل اقتباس مُهرَّب أو `missing_iostream` لبرنامج لا يستخدم cout/cin/endl). لذلك كان سقف recall 56.25% نظرياً، والأرقام القديمة «بعد» كانت recall 36–38% وprecision 76–83% بسبب ازدواج `missing_namespace_std/missing_closing_brace`، وخلط `out/in` مع `cout/cin`، وفشل تصفية `missing_semicolon` لعناصر lexical/parse cascades، وخطأ مطابقة التعديل بالمشكلة في تقييم «بعد».

الأرقام الأصلية قبل الإصلاح (من `HEAD`، 8000 span):

| k | Recall قبل | Recall بعد | Precision قبل | Precision بعد |
|---:|---:|---:|---:|---:|
| 2 | 48.88% | 36.63% | 52.91% | 80.11% |
| 3 | 47.17% | 36.25% | 54.48% | 82.62% |
| 4 | 48.50% | 38.31% | 54.53% | 78.66% |
| 5 | 46.10% | 38.10% | 54.40% | 75.96% |
| 6 | 45.67% | 38.17% | 55.83% | 76.19% |

**بعد إصلاح المولّد/التقييم والكاشف:** نفس 2000 طفرة ونفس البذرة `20261217`، ومُنع احتساب الـspans غير الصالحة (4500 صالح، 3500 مستبعد)، مع تتبع سطر إزاحة القوس المفتوح الصحيح وربط مشكلة `missing_closing_brace` بسطر الفتح كما في golden. «قبل» في الجدول الجديد = تجميع المعرّف القديم على نفس الـspans الصالحة؛ «بعد» = `collectTeacherDiagnostics` + دمج/تصفية الكاشفات وتحسيناتها:

| k | Recall قبل (legacy) | Recall بعد | Precision قبل (legacy) | Precision بعد |
|---:|---:|---:|---:|---:|
| 2 | 99.78% | 99.78% (457/458) | 63.03% | 99.56% (457/459) |
| 3 | 100% | 99.85% (659/660) | 64.33% | 99.55% (659/662) |
| 4 | 99.89% | 99.89% (927/928) | 65.61% | 99.57% (927/931) |
| 5 | 99.46% | 99.38% (1113/1120) | 66.79% | 99.91% (1113/1114) |
| 6 | 99.40% | 99.40% (1326/1334) | 68.07% | 99.62% (1326/1331) |
| **الإجمالي** | **99.64% (4484/4500)** | **99.60% (4482/4500)** | **66.14% (4484/6780)** | **99.67% (4482/4497)** |

توزيع العائلات على الـ2000 (متوقع/مغطى): `invisible_char` 876/876، `missing_iostream` 805/805، `missing_namespace_std` 763/765، `missing_closing_brace` 869/870، `arabic_semicolon` 445/447، `missing_semicolon` 396/400، `wrong_stream_direction` 94/102، `unterminated_string` 104/104، `misspelled_std_name` 130/131. المتبقي 18 miss و15 issue غير مطابق إجمالاً (حواف تفاعل بين invisible مع cout/>> أو semicolon مع unterminated)، وعتبة H3 (recall ≥90% وprecision ≥95%) **متحققة**. تحققت 597/597 اختبار وحدة (59 ملفاً) و`golden --gate` بلا فشل، وفحص الدخان الإنتاجي 10/10 مدخلات بلا أخطاء سجلات.

## اختبار الإزالة والعدّ

- الحالة المرجعية `cout << "عم"رو";;`: `accepted=true`, `rounds=1`, `totalCount=1`, root=`stray_quote_inside_string@5`.
- الكود الخماسي: `accepted=true`, `rounds=1`, `totalCount=5`، الدفعات: steady=2، struggling=1، flying=4.
- اختبارات `QuoteCount.test.ts`: 20/20 حالة تنصيص ناجحة بعداختبار الإزالة، والعدد المعلن لا يزيد على الضروري.
- اختبارات الصياغة 1–20: 20/20 ناجحة؛ فعل الإصلاح: 1→أصلحه، 2→أصلحهما، 3–20→أصلحها، والعرض مرتب بالسطر مع بقاء أولوية الاختيار.

## اختبار الإنتاج الحقيقي (السياسة الجديدة — 52d7b8d)

- الحالة المرجعية والست حالات الأساسية: كلها ناجحة؛ `valid` ينتقل إلى `name-success`، و`cin` يُدخل `7` ويعرض `14`، و`division-zero` يعطي رسالة التوقف دون «السطر 1».
- الكود الخماسي (steady/struggling/flying): الرد الأول يعرض «الكود فيه 5 أخطاء صغيرة» مع الإصلاحات الخمسة مرتبة ثم «الكود بعد التصحيح» ثم «💡 تذكر».
- في المستويات الثلاثة: `data-diagnostic-message` في اللوحة = نص TeacherDecision، بينما النص المرئي في اللوحة مختصر («فيه خطأ في السطر N.» أو «فيه خطأ يحتاج إلى مراجعة.»)، النص القديم «المواضع التي تحتاج إصلاحاً» غير موجود، التفاصيل التقنية مغلقة (`detailsOpen=false`).
- الـhighlights: steady (2 glow، 3 soft)، struggling (1 glow، 4 soft)، flying (4 glow، 1 soft).
- المحاولة الثانية (steady): ظهرت بطاقة `[data-teacher-intervention="consent"]` بعنوان «يبدو أنك تحتاج إلى مساعدة، هل تسمح لي أن أتدخل؟» مع الكود المصحح والتدخل الكامل.
- `production-evidence/run-smoke.mjs` ينتظر ظهور فقاعة المعلم ونص الرد الكامل وانتهاء الكتابة قبل ضغط المحاولة الثانية؛ النتيجة محفوظة في `test-results/production-smoke/summary.json` (أُعيد تشغيلها بعد إصلاحات اللوحة والحبّة والتمرير والإبراز؛ 7 حالات أساسية + الكود الخماسي بالمستويات الثلاثة + بطاقة التدخل).

## اللقطات

- [baseline-reference.png](test-results/production-smoke/baseline-reference.png)
- [baseline-valid.png](test-results/production-smoke/baseline-valid.png)
- [baseline-stream-direction.png](test-results/production-smoke/baseline-stream-direction.png)
- [baseline-capital-cout.png](test-results/production-smoke/baseline-capital-cout.png)
- [baseline-division-zero.png](test-results/production-smoke/baseline-division-zero.png)
- [baseline-cin.png](test-results/production-smoke/baseline-cin.png)
- [baseline-mobile-390-reference.png](test-results/production-smoke/baseline-mobile-390-reference.png)
- [five-error-steady-first.png](test-results/production-smoke/five-error-steady-first.png)
- [five-error-steady-second-intervention.png](test-results/production-smoke/five-error-steady-second-intervention.png)
- [five-error-struggling-first.png](test-results/production-smoke/five-error-struggling-first.png)
- [five-error-flying-first.png](test-results/production-smoke/five-error-flying-first.png)

ملاحظة: ملفات الصور محفوظة وتم التحقق من وجودها ومقاسها ونتائج DOM المرتبطة بها، لكن بيئة النموذج الحالية لا تدعم إدخال الصور بصرياً، لذلك تبقى مراجعة الصور البشرية مطلوبة قبل الإطلاق النهائي.

## محادثات المراجعة

- `REVIEW_QUEUE.md`: 50 محادثة كاملة (25 مفردة + 25 متعددة الأخطاء)، أنواع طلاب مختلفة (struggling/steady/flying)، مع الحالة PENDING HUMAN REVIEW.
- لا تحتوي أي بيانات طلاب حقيقية؛ مولدة من golden والطفرات الاصطناعية.

## آخر تحديث — تشخيص مهيكل وإصلاح نطاقي دقيق (2026-12-18)

- `TeacherText`: فصل مقاطع backticks أولاً، ومنع مطابقة النثر من عبورها؛ لم تعد `"` أو `.` أو `;` المفردة حبّات كود في النثر؛ `"عم"رو"` و`"عمرو"` كل منهما حبّة LTR واحدة مع نطق `.sr-only`، مع اختبارات انحدار.
- `formatFullDiagnosisMessage`: صيغة «الكود فيه …:

- السطر N — … / قبل / بعد / توجيه» لكل خطأ، بلا `correctedCode` ولا بلوك «الكود بعد التصحيح»، وبلا `"` خام أو `;` مفردة في النثر؛ `TeacherRichText` يعرض الاستمرارات داخل عنصر القائمة نفسه وCSS يحافظ على الأسطر.
- خادم `hiddenFixer`: يعيد `edits` مطابقة لـ`input.code` الأصلي (المرجع: `{line:5,from:13,to:20,replacement:'"عمرو"'}` مع بقاء `;;`)، ويشتق تعديلات متوافقة عند تعدد الجولات، مع إبقاء `plan` خالياً من الحل قبل الموافقة.
- `LessonScreen` و`CodeEditor`: تدخل hidden يطبّق `edits` النطاقية في معاملة واحدة قابلة للتراجع بدل استبدال البرنامج كله؛ اختبار Playwright يتحقق أن السطر 5 وحده تغيّر وبقيت بقية الأسطر.
- التحقق: `npx tsc --noEmit` بلا مخرجات؛ `lint:messages` و`check:tokens` ناجحان؛ `npm test` **57 ملفاً / 566 اختباراً**؛ Playwright الكامل **194/194** (22.4m)؛ `npm run build` ناجح؛ الحزمة `assets/index-81SCGJ3X.js`.
- الإنتاج: PM2 restart؛ `/api/health` = `{"status":"ok"}`؛ الحزمة المخدومة تطابق dist؛ smoke: 7/7 حالات أساسية + الكود الخماسي بالمستويات الثلاثة (5 خطوات مهيكلة) + بطاقة التدخل؛ `summary.json` (10 مدخلات) و11 صورة محدثة؛ مراقبة PM2 03:39:22–03:42:45+01:00: 0 بايت جديدة، error log 0 بايت، 0 أخطاء/5xx.

## آخر تحديث — تحسين G3b H1 الحي (Hidden Fix) (2026-12-18)

- `server/hiddenFixer.ts`: تطبيع نطاقات النموذج (to حصرية/شاملة، حدود الرموز، النطاق الكامل للسطر عند from=to=1، لصق النطاقات بالتشخيصات)، دمج الإصلاحات الحتمية مع تعديلات النموذج مع إعادة المحاولة على مجموعات بديلة، وإصلاحات حتمية موسعة (type_mismatch للنصوص والمؤشرات، missing_return، missing_colon، الأقواس، stream_without_value، unterminated_comment/string متعددة الأسطر، invalid_array_subscript، assignment_in_condition، stray_character، loop_empty_body، redefined_variable، undeclared_variable، function_argument_mismatch، linker_error، arabic_comma، runtime_nonzero_exit) مع الحفاظ على `literalsPreserved` وfail-closed وعدم تسريب الحل قبل الموافقة/المستوى 3.
- `server/modelProfiles.ts`: إرسال `reasoning:{enabled:false}` مع DeepSeek الحالي (نفس المزود/النموذج) بعد أن بدأ المزود الوسيط بإرجاع `reasoning_tokens` تستهلك `max_tokens` وتترك المحتوى فارغاً.
- `server/teacherRoutes.ts` و`scripts/live-hidden-eval.ts`: توحيد موجه النموذج (`to` حصرية مع مثال)، تحليل JSON آمن، إعادة محاولة للردود الفارغة/429، وتشغيل deterministic-first كمسار الإنتاج ثم النموذج فقط عند رفض الخطة الحتمية.
- `src/teacher/HiddenAndModel.test.ts`: إضافة 4 اختبارات (تطبيع النطاقات الحصرية دون لمس النصوص، الإصلاحات الحتمية الجديدة، الدمج مع تعديلات النموذج، والرفض fail-closed عند تغيير حرفي).
- قياس 150 حالة حية (`LIVE_HIDDEN_LIMIT=150`): **قبل 124/150 = 82.7% → بعد 137/150 = 91.33%** (`reports/live-hidden.json`). المصادر: 136 `local_template` (منها 37 حالة صحيحة) + 1 `model_verified`؛ الفشل المتبقي 13 حالة runtime/logic تحتاج تغيير سلوك/ناتج متوقع وليست أخطاء ترجمة.
- الاختبارات والتحقق: `npx tsc --noEmit` بلا مخرجات؛ `npm test` **57 ملفاً / 570 اختباراً ناجحاً**؛ `npm run build` ناجح (نفس الحزمة `assets/index-81SCGJ3X.js`)؛ `node production-evidence/run-smoke.mjs` ناجح (10 مدخلات و11 صورة).
- النشر: تم `pm2 restart codeplay-app` (Deployment 14) بعد تحقق شرط G3b الحي ونجاح الاختبارات؛ `/api/health` = `{"status":"ok"}`؛ الحزمة المخدومة `assets/index-81SCGJ3X.js` تطابق dist (SHA-256 `482fa2bf758de8e790eb1413d2aec31ddc9123820e1a199773556697e26a3e33`).

## آخر تحديث — جمع كل التشخيصات بدقة وخطة إصلاح fail-closed (2026-12-18)

- جمع التشخيصات: أزيل القصّ الصامت `slice(0,8)`؛ حد أمان موثق `MAX_COMPILER_DIAGNOSTICS=50` مع إظهار `+N أخطاء أخرى`؛ لا دمج لأسطر fallback؛ مفتاح الموضع `id+line+from+to+endLine`؛ مطابقة compiler→static حسب id+line+أقرب عمود/نطاق دون `legacy[index]`؛ كل تكرارات `Cout/cot/Endl/Cin` واكتشاف `cout >>`/`cin <<` والرموز غير الصالحة؛ إزالة تكرار lexical/compiler فقط عند نفس الموضع المؤكد، مع إبقاء lexical + missing_semicolon الحقيقيين في `cout << "عم"رو"` وموضعين مستقلين لحرفين غير مرئيين/فاصلتين عربيتين في نفس السطر ومطابقة الجذور المتعددة.
- خطة hidden fail-closed: تمرير `expectedOutput`/`checkPassed` من الواجهة والخادم والتقييم الحي عند وجودهما؛ رفض `accepted:true` مع `edits=[]`؛ إعادة `remainingDiagnostics` كاملة بلا `replacement`؛ ربط edits/corrections وحتى reveal بالموضع الفريد؛ 5 جولات قصوى مع إعادة التشخيصات المتبقية؛ دعم 10 أخطاء بلا فقدان؛ إبقاء runtime/logic كتشخيص مراجعة يدوية بلا اختراع «السطر 1».
- العرض: `formatFullDiagnosisMessage` يعرض كل الخطوات كما هي بلا الكود المصحح؛ عند فشل الخطة تعرض الواجهة `formatDiagnosticsMessage` لكل التشخيصات المكتشفة/المتبقية وتبرز كل النطاقات عبر `highlightRanges` (وتنظف الإبراز إن كان التشخيص بلا نطاق مثل runtime/logic)، مع الحفاظ على `data-diagnostic-message` وتوافق OutputPanel.
- الاختبارات: `npx tsc --noEmit` بلا مخرجات؛ `lint:messages` و`check:tokens` ناجحان؛ `npm test` **58 ملفاً / 588 اختباراً**؛ Playwright الكامل **195/195** (20.2m)؛ `npm run build` ناجح؛ اختبارات جديدة في `src/teacher/MultiErrorDiagnostics.test.ts` (18) واختبار e2e للرد الاحتياطي المتعدد.
- النشر: `pm2 restart codeplay-app` (Deployment 15)؛ `/api/health` محلياً وبعيداً = `{"status":"ok"}`؛ الحزمة المخدومة `assets/index-BzGoP6fy.js` تطابق dist (SHA-256 `e2676adac944a8f9d6b5b64cb48d286f2f184bc4f4637d65e17d90886d20d0c9`)؛ smoke النهائي 10 مدخلات و7 حالات أساسية ناجحة + الكود الخماسي (5 خطوات/5 إبرازات + بطاقة التدخل)؛ مراقبة PM2 3 دقائق: +4,896 بايت في out، error=0 بايت، 0 أخطاء/4xx/5xx.

## آخر تحديث — Pilot «نموذج أولاً + أدوات تتحقق» (`MODEL_FIRST`) (2026-12-18)

- `server/modelFirstDiagnosis.ts` (جديد): مسار model-first يستدعي DeepSeek الحالي أولاً (`deepseek/deepseek-v4.1-flash-1214`، `max_tokens=3000` دون تغيير المزود/النموذج) بكود حتى 50k داخل `<student_data>` مع تعليمات حقن واضحة، وكل التشخيصات المتاحة حتى 50 مع إبلاغ صريح عند الحد أو القصّ، ونتيجة التنفيذ و`expectedOutput`/`checkPassed`/`goal`/`studentLevel`، ومخطط JSON صارم للأخطاء المتعددة/المركبة مع إعادة محاولة واحدة فقط عند JSON غير صالح أو فشل عابر.
- التحقق الحتمي: رفض المخطط الخاطئ، حد 30 خطأً مع `truncatedErrors`، إحداثيات `{line,from,to}` تُحسب من نص الكود نفسه بعد تطابق `before` الفريد على السطر، استبعاد الإصلاحات بلا موضع موثوق مع إبقاء التشخيص كمراجعة يدوية بلا إحداثيات مزيفة، رفض تغيير النصوص العربية/الحرفية أو التعديل المتعدد الأسطر أو إعادة كتابة البرنامج، تحقق `validateFixShape`/`literalsPreserved` والترجمة عبر `compileWithBwrap` والتشغيل عبر `executeSandbox` عند توفر الناتج/السلوك، deterministic supplements عند الحاجة فقط، ورفض أي إصلاح نموذجي لا يبقى حرفياً في التعديلات النهائية (`model_edit_not_preserved`) أو يجعل الترجمة أسوأ (`model_compile_regressed`). لا يُقبل `accepted=true` مع `edits=[]`.
- السلوكي/التشغيلي يظهر كخطوة «يحتاج إلى مراجعة يدوية» ضمن `corrections` و`remainingDiagnostics` دون اختراع سطر أو حل. عند فشل النموذج أو رفض كل الإصلاحات يعود المسار الحتمي `buildHiddenPlan` كما هو (`source: deterministic` أو `fallback`)، ويسجّل `source` و`usage` ومصدر التشخيص في `teacher.hidden_plan` و`diagnosisSources` في `server/quality.ts` دون نصوص كود أو أسرار.
- `server/hiddenFixer.ts` و`server/teacherRoutes.ts`: تصدير `storeHiddenPlan` وربط المسار بالعلم الجديد، ودعم `MODEL_FIRST` في فحص التفعيل و`reveal`، مع إبقاء مسار `HIDDEN_FIX` القديم حرفياً عند إيقاف العلم. `server/flags.ts` + `config/flags*.json`: `MODEL_FIRST` (on إنتاجياً، off في staging وe2e)؛ `src/screens/LessonScreen.tsx`: استدعاء الطلب الشامل واستقبال `source` ومهلة 24 ثانية وتسجيل المصدر؛ `server/quality.ts` و`src/engine/telemetry.ts`: حفظ المصدر والاستخدام في السجلات الآمنة.
- الاختبارات: `src/teacher/ModelFirstDiagnosis.test.ts` (16 اختباراً) تشمل 5 أخطاء مركبة مع خطأين في سطر واحد وحفظ الحرفيات، سطراً/مقطعاً خاطئاً بلا إحداثيات مزيفة، JSON غير صالح/فارغ/انقطاع/صفر أخطاء → fallback، محاولة تغيير حرفي/إعادة كتابة → fail-closed، تعارض الإصلاحات المتداخلة، Flag off بلا نداء إضافي، وصول `expectedOutput`/`checkPassed` للنموذج واستخدامهما في التحقق، حد 50 تشخيصاً، واختبار سلامة telemetry. `production-evidence/run-smoke.mjs`: يتحقق الآن من 5 أخطاء مهيكلة للكود الخماسي ومن أن التدخل يطبق تعديلات النطاق فقط (`scopeOnly=true`) مع إبقاء الحالات السبع وبطاقة التدخل.
- التحقق النهائي (مُعاد 2026-12-18 23:30–23:33): `npx tsc --noEmit` exit 0 بلا مخرجات؛ `npm run lint:messages` و`npm run check:tokens` ناجحان؛ `npm test` **60 ملفاً / 613 اختباراً** (152.54s، exit 0، `/tmp/kilo/npm-test-model-first.log`)؛ `npx vite build --outDir /tmp/kilo/dist-check` أعاد نفس بصمة `index-7Q6IhD1-.js` مؤكداً تطابق dist مع المصادر؛ أحدث سجل Playwright كامل متاح `/tmp/kilo/playwright-final.log` يعرض **195 passed** (21.8m، 22:44:01، flags e2e مع `MODEL_FIRST=off` و`AI_MOCK=true`) لكنه يسبق آخر تعديل `server/modelFirstDiagnosis.ts` (23:17:35) ولم يُعَد تشغيله الكامل حسب التعليمات.
- الإنتاج: `pm2 restart codeplay-app`؛ `/api/health` محلياً وبعيداً = `{"status":"ok"}`؛ الحزمة المخدومة `assets/index-7Q6IhD1-.js` تطابق dist (SHA-256 `3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`).
- Smoke النهائي: exit 0؛ الحالات السبع (`reference`, `valid`→`name-success`, `stream-direction`, `capital-cout`, `division-zero` مراجعة يدوية، `cin` 7→14، `mobile-390-reference`) ناجحة وجميعها `containsExpected=true` في `/tmp/kilo/production-smoke-final.json` و`test-results/production-smoke/summary.json` (10 مدخلات، 11 صورة)؛ `reference` أصبحت خطوة واحدة والكود الخماسي (steady/struggling/flying) يعرض 5 أخطاء مهيكلة، والطيف/الإبرازات صحيحة: `["Cout","cot",">>","\"سلام\"","\"عم\"رو\""]` مع glow/soft: steady 2/3، struggling 1/4، flying 4/1؛ التدخل في steady طبق تعديلات النطاق فقط (`scopeOnly=true`).
- اختبار الإنتاج متعدد الأخطاء عبر `execute` + `hidden-fix` بكود اصطناعي: الكود الخماسي (`/tmp/kilo/prod-five-final.json`) أعاد `source: model_first`, `accepted: true`, `rounds: 1`, `totalCount: 5`, `correctionsCount: 5`, `edits: 5` بالإحداثيات `9:13-20`, `8:13-19`, `7:10-12`, `6:5-8`, `5:5-9`, `remainingCount: 0`؛ الحالة المركبة بخمسة أخطاء (خطآن في السطر 5: فاصلة عربية + `Cout`، ثم `int x = "ب"`، و`>>`، واقتباس زائد) أعادت في `/tmp/kilo/prod-flow-final.json` وفحص جديد `/tmp/kilo/prod-composite-verify.json` (23:30:45+01:00) `source: deterministic` مع fallback `fallbackReason: model_compile_regressed`, `accepted: true`, `rounds: 2`, `totalCount: 5`, `correctionsCount: 5`, `edits: 5` (`modelFirst: {attempted:true, modelErrors:5, rejectedFixes:0}`)؛ ومرجع التنصيص أعاد `deterministic` بسبب `model_edit_not_preserved` مع خطوة واحدة وتعديل `5:13-20`. لم تُطبع مفاتيح أو بيانات طلاب.
- مراقبة PM2 منذ إعادة التشغيل (read-only، دون نسخ/حذف؛ من 23:23:23.626 إلى 23:38:18): `codeplay-app-out.log` نما 207,826 بايت (15,125,368 → 15,333,194؛ منها 5,300 بايت طلبات 200 للأصول وhealth عند 23:34:54–55 و23:38:18)، و`codeplay-app-error.log` بقي 0 بايت، والعملية `online`؛ 0 HTTP 5xx و0 سجلات level 50/60 و0 استثناءات (أكواد: 200:443، 201:10، 202:9، 401:1، 400:1، 409:5؛ مستويات: 30:946، 40:5)؛ طلب عميل واحد `aborted` (level 30، `err.type=Error`/`ECONNRESET`، status 400 عند 23:23:54) و5 تحذيرات level 40 «Narration fallback activated». لا تعديل على `backups/` أو `name\` ولا commit.

## آخر تحديث — التحقق النهائي لـ Pilot «نموذج أولاً + أدوات تتحقق» (2026-12-19)

- السبب الجذري لعودة الحالة المركبة إلى `model_compile_regressed`: في الاستدعاء الحقيقي أعطى النموذج لخطأ النوع في السطر 6 (`int x = "ب";`) `after: ""` (مراجعة يدوية فقط)، وبعد تطبيق إصلاحات النموذج الأربعة الأخرى ظهر خطأ `type_mismatch` في السطر 6 الذي كان محجوباً بأخطاء لغوية سابقة، فرجع حارس الجولة الأولى `model_compile_regressed` قبل تشغيل deterministic supplements. بعد السماح بالـsupplement الآمن، دمج `deriveScopeEdits` تعديلي السطر 5 في hunk واحد فأطلق `model_edit_not_preserved`.
- `server/modelFirstDiagnosis.ts`: (1) تشخيص غير مطابق في الجولة الأولى يُسمح بمعالجته بـsupplement حتمي فقط إذا لم يتقاطع مع أي تعديل نموذجي مطبّق، وكان النموذج قد أبلغ عن خطأ يدوي متقاطع معه، ووُجد supplement مطابق لمعرّف التشخيص؛ وإلا يبقى `model_compile_regressed` fail-closed. (2) عند استخدام supplements تُبنى `scopeEdits` من تعديلات النموذج الدقيقة + supplements معاد إسقاطها إلى إحداثيات الكود الأصلي إذا أعاد تطبيقها إنتاج `finalCode` حرفياً؛ وإلا يبقى مسار الفرق مع حارس `model_edit_not_preserved`.
- `src/teacher/ModelFirstDiagnosis.test.ts`: اختباران جديدان (المجموع 18): حالة الإنتاج المركبة بخطأين في السطر 5 + `int x = "ب"` يدوي + `>>` + اقتباس زائد تعطي `model_first` بجولة 2 و5 خطوات/تعديلات مع إحداثيات `6:5-8` للـsupplement؛ واختبار fail-closed يعيد `deterministic` مع `model_compile_regressed` عندما لا يكون الخطأ الظاهر مشخّصاً من النموذج.
- التحقق النهائي على الكود الأخير: `npx tsc --noEmit` exit 0؛ اختبار `ModelFirstDiagnosis.test.ts` **18/18**؛ `npm test` **60 ملفاً / 615 اختباراً** (141.84s، exit 0، `/tmp/kilo/npm-test-post-composite.log`)؛ `npm run build` ناجح والحزمة `assets/index-7Q6IhD1-.js` (SHA-256 `3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`)؛ Playwright الكامل على خادم 3107 معزول بعد بناء طازج (flags e2e بـ`MODEL_FIRST=off` و`AI_MOCK=true`) **195 passed (21.5m)** في `/tmp/kilo/playwright-post-composite.log` وأُغلق المنفذ بعدها.
- النشر والتحقق: `pm2 restart codeplay-app` (Deployment 18، 00:14:11+01:00)؛ `/api/health` محلياً وبعيداً عبر `--resolve ...:443:185.40.234.172` = `{"status":"ok"}`؛ الحزمة المخدومة عن بعد مطابقة لـdist بالبصمة نفسها. فحص الإنتاج المركب (`/tmp/kilo/prod-composite-post.json`): `source: model_first`, `accepted: true`, `rounds: 2`, 5 تصحيحات/تعديلات، `remainingCount: 0`، `modelFirst: {attempted:true, modelErrors:5, rejectedFixes:0, runtimeChecked:false}`، والتعديلات: `8:13-20` اقتباس، `7:10-12`، `6:5-8` `const char*`، `5:20-21` `;`، `5:5-9` `cout`.
- smoke: `node production-evidence/run-smoke.mjs` exit 0؛ 10 مدخلات في `/tmp/kilo/production-smoke-post.json` و`test-results/production-smoke/summary.json`: الحالات السبع كلها `containsExpected=true`، والكود الخماسي في المستويات الثلاثة 5 خطوات مهيكلة مع الإبرازات `["Cout","cot",">>","\"سلام\"","\"عم\"رو\""]`، والتدخل في steady `scopeOnly=true`.
- مراقبة PM2 (read-only، دون نسخ/حذف؛ 00:14:11–00:20:52+01:00): من offset 15,336,825 إلى 15,549,230 (+212,405 بايت حتى 00:17:52 ثم +0 بايت خلال 00:17:52–00:20:52)؛ `codeplay-app-error.log` بقي 0 بايت والعملية `online`؛ 0 HTTP 5xx و0 سجلات level 50/60 و0 أخطاء تطبيق (أكواد 200:452، 201:10، 202:10، 400:1، 401:1، 409:4؛ مستويات 30:963، 40:6)؛ طلب عميل واحد `aborted` (level 30) و6 تحذيرات level 40 «Narration fallback activated» (1 `invalid_narration` و5 `deepseek_429`). لا commit ولا لمس لـ`backups/` أو `name\`.

## آخر تحديث — صياغة «اجعلها من … إلى …» وتنظيف التوجيه وإصلاح هيدر النتيجة (2026-12-19)

- `src/teacher/HiddenPlanMessage.ts`: استُبدلت أسطر «قبل:/بعد:» في `describeIssueCorrection` و`formatStructuredCorrection` و`formatDiagnosticsMessage` بصيغة «اجعلها/اجعله من `X` إلى `Y`.» مع ضبط الضمير حسب نوع الوصف؛ وعند عدم وجود تعديل آمن تظهر «هذا يحتاج إلى مراجعة يدوية: …»؛ توجيه علامة التنصيص الزائدة أصبح «احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.».
- `server/modelFirstDiagnosis.ts` و`server/hiddenFixer.ts`: تمرير `issueId` للصياغة الجديدة، تطبيع `\"` في `sanitizeProse`، وتوجيه عربي يمنع الرموز الهاربة؛ الخادم يعيد الصياغة الجديدة في كل المصادر (`model_first`/`deterministic`/`local_template`/`fallback`).
- `src/teacher/hints.ar.json` و`src/packs/cpp/errors.json` و`src/teacher/ArabicGuard.ts`: إزالة الاقتباسات الخامة/الهاربة من التوجيه الأول والرسائل المرتبطة بعلامة التنصيص.
- `src/styles.css` و`src/styles/lesson.css`: هيدر لوحة «النتيجة» أصبح `flex-wrap` منظم مع `min-width:0`، فلا يتداخل العنوان مع حالة الخطأ/الوقت/زر المسح في أي عرض، مع إبقاء الوقت وزر المسح ظاهرين.
- الاختبارات: `npm test` **60 ملفاً / 616 اختباراً** (141.76s)؛ Playwright الكامل **195/195** (21.1m) مع تحديث لقطات `teacher-visual` المقصودة؛ أضيفت فحوص «من…إلى…»، غياب «قبل/بعد»، وعدم تداخل الهيدر في 360/390/768/1024/1366.
- النشر: `pm2 restart codeplay-app`؛ `/api/health` محلياً وبعيداً = `{"status":"ok"}`؛ الحزمة المخدومة `assets/index-DxMrBOqz.js` تطابق dist (SHA-256 `4a81f80a20887174f16599c5bc34dc7cc8bb3f7fed6348152f5fa4bd37d2087b`).
- smoke: exit 0؛ 10 مدخلات في `test-results/production-smoke/summary.json`؛ جميع القراءات `hasBeforeAfter=false` و`headerOverlap=false` و`headerControlsVisible=true`؛ الحالات السبع ناجحة، والكود الخماسي في المستويات الثلاثة 5 خطوات مهيكلة/5 «من…إلى…»/5 إبرازات.
- فحص الإنتاج عبر Playwright (كود بخطأين في السطر 5: اقتباس زائد + فاصلة منقوطة ناقصة؛ 1366x768 و390x844): «الكود فيه خطآن…» تظهر بخطوتين، كلتاهما «اجعلها من … إلى …»، `beforeAfter=false`، الحبّات LTR وترتيبها صحيح، لوحة النتيجة «فيه خطأ في السطر 5.» بلا تكرار، `headerOverlap=false`، بلا تمرير أفقي.
- مراقبة PM2 (قراءة فقط بلا نسخ/حذف؛ 01:42:58–01:45:58+01:00): `out.log` +0 بايت (15,888,580)، `error.log` 0 بايت، العملية `online`؛ فحص من offset النشر السابق (339,350 بايت): 0 HTTP 5xx و0 سجلات level 50/60. لا commit ولا لمس لـ`backups/` أو `name\`.


## آخر تحديث — تشخيص واعٍ بسياق التحدي ودمج إصلاحات السطر الواحد (2026-12-19)

- أضيف `ChallengeContext` ليُمرَّر للنموذج: عنوان التحدي والمشهد، نص المهمة الحالية، ملخص المشهد، التلميحات، الناتج المتوقع/الممنوع، شروط النجاح، واللغة المستهدفة؛ النموذج يستخدمها لفهم قصد الطالب (مثل الاسم في مهمة «اجعل الكمبيوتر يناديك»).
- أخطاء السطر نفسه تُدمج في خطوة واحدة نهائية تُحسب من الكود المصحح: «السطر 5 — خطآن: …» مع «اجعله من `cout << "عم"رو"` إلى `cout << "عمرو";`.» بدلاً من خطوتين متعارضتين.
- الاختبار الحي على الإنتاج أعاد `model_first` مع خطوتين (اقتباس + فاصلة منقوطة) وتعديلين دقيقين، واللقطة `test-results/production-smoke/live-context-task-name.png`.
- `npm test`: 620/620؛ Playwright الكامل 195/195؛ الحزمة المنشورة `assets/index-C-HfIOxC.js`؛ smoke 10/10؛ لا أخطاء/5xx في سجلات PM2 المرصودة.


## آخر تحديث — إصلاح التدخل النطاقي واختبار 10 حالات مركبة بصرياً (2026-12-19)

- أصبح اسم الطالب المخزّن جزءاً من `ChallengeContext`، ويُستخدم في نموذج التشخيص والمسار الحتمي لإصلاح الاسم داخل الاقتباس الزائد (`"عم"مرو"` → `"عمرو"`).
- تعديلات الاستجابة أصبحت غير متداخلة في إحداثيات الكود الأصلي، فأصبح زر «نعم، ابدأ» يطبق تعديلات نطاقية دقيقة في معاملة واحدة دون إعادة كتابة البرنامج؛ تم اختبار ذلك حياً في 10 حالات مركبة.
- كشف الحروف غير المرئية يشمل ZWNJ/ZWJ، ولا يظهر خطأ `single_stream_operator` تتابعي عند وجود `<<` أصلاً.
- النتائج: `npm test` **625/625**؛ 10/10 اختبارات بصرية حية على الإنتاج (`test-results/production-visual-10/`) مع 10/10 بطاقات تدخل و10/10 إصلاحات نطاقية؛ smoke 10/10؛ الحزمة `assets/index-Dj3_UqOn.js`؛ لا أخطاء/5xx في السجلات.


## آخر تحديث — إصلاح المعلم حرفاً بحرف وعرض احترافي متدرج (2026-12-19)

- أثناء التدخل لم يعد التصحيح يظهر «فجأة»: `CodeEditor.applyEdits(..., 'typewriter')` يمر على كل موضع خاطئ، يضيئه ويتمرر إليه، يحذف الحروف القديمة واحداً واحداً، ثم يكتب البديل حرفاً بحرف مع إيقاع للترقيم، ثم يضيء النتيجة قبل الانتقال للموضع التالي؛ الأسطر الأخرى لا تُلمس، ومع `prefers-reduced-motion` يبقى التطبيق فورياً.
- اختباران بصريان حيّان على الإنتاج: 10 حالات مركبة أولى (`test-results/production-visual-10/`) و10 حالات إضافية للحركة (`test-results/production-animation-10/`)؛ اجتازت جميعها (`scoped=true`، لقطة أثناء الكتابة لكل حالة، 15–44 إطاراً، مدة ظاهرة 6.3–8.7 ثانية). المجموع **20 حالة بصرية حية**.
- `npm test`: **627/627**؛ smoke **10/10**؛ الحزمة المنشورة `assets/index-C_WRCLN0.js`؛ لا أخطاء/5xx.


## آخر تحديث — تشخيص منطقي حتمي من الشرط الفعلي (2026-12-19)

- لم يعد فشل شرط التشغيل (الناتج مختلف/سطر واحد) يُترك لنص عام يعيد صياغته السرد؛ أضيف `LogicDiagnosis` يقرأ `wait.check` ويحلل `stdout` وأسطر `cout`، فيشرح السبب الحقيقي بدقة ويضيء مواضع إدخال `<< endl` (السطر 5 أولاً) أو الفرق في الناتج.
- حالة اللقطة (task-more مع 3 أوامر طباعة بلا endl) أصبحت رسالتها: «الناتج ظهر كله في سطر واحد: `مرحباأهلاعمرو`... الأسطر 5 و6 و7 لا تنتهي بـ `<< endl`... أضف endl في نهاية السطر 5»، بلا طلب جملة «أنا أتعلم C++» غير اللازمة وبمؤشر على السطر الصحيح.
- `npm test`: **631/631**؛ smoke **10/10**؛ الحزمة `assets/index-Sk9YarGJ.js`؛ لا commit.


## آخر تحديث — وضع «النموذج فقط» وإصلاحات الهاتف بعد محاكاة 10 طلاب (2026-12-20)

- `MODEL_ONLY` مفعّل في الإنتاج: `SceneEngine` والخطوات الثابتة لا تُنفَّذ؛ النموذج وحده يدير التدريس عبر `/api/teacher/drive` بأدوات واجهة حرة (إبراز، Spotlight، كتابة/تشغيل/استعادة كود، إكمال التحدي، وغيرها) ويستلم سيناريو التحدي كتوجيهات مرجعية فقط.
- أُزيل سؤال «tap-line» الثابت نهائياً؛ لا توجد خطوات مفروضة من المشاهد.
- إصلاحات الهاتف: شبكة ورقة المعلم، ارتفاع peek، إخفاء الميتا في peek، زر «وسّع/طي»، زر المعاينة يفتح الورقة الموسعة، أهداف لمس 44px للأزرار الأساسية وإغلاق الإكمال، وعدم وجود تمرير أفقي أو قصّ.
- التحقق الحي: 10 جلسات طلاب معزولة (كمبيوتر 1366 + هاتف 390 و360) بسيناريوهات وأخطاء مركبة مختلفة: 10/10 بلا أخطاء، 0 fallback، 0 بطاقات، 0 تجاوز أفقي، 0 أهداف لمس صغيرة على الهاتف، 49 لقطة في `test-results/ten-students/`.
- `npm test`: **634/634**؛ الحزمة المنشورة `assets/index-DwPr1j9y.js`؛ لا أخطاء/5xx. التغييرات دون commit/push.


## آخر تحديث — اتساق لوحة النتيجة واحترافية استخدام الأدوات (2026-12-20)

- في وضع النموذج فقط لم تعد لوحة النتيجة تعرض تشخيصاً خوارزمياً قديماً يتعارض مع شرح المعلم؛ تعرض `annotate_output` القادم من النموذج (أو رسالة محايدة عند غيابه).
- أضيف دليل استخدام أدوات احترافي كامل في موجّه النموذج مع أمثلة لكل حالة (فشل/سؤال/نجاح)، وتحقق خادمي من صحة النطاقات والرموز ومنع `complete_lesson` عند الفشل، وإرسال `lastActions` للدور التالي.
- تحقق حي: لوحة النتيجة أصبحت مطابقة لرسالة المعلم (`panelSource=model`)، واختار النموذج `highlight_text + annotate_output` دون Spotlight مزعج.
- `npm test`: **636/636**؛ الحزمة والتحقق الصحي سليمان؛ التغييرات دون commit/push.
