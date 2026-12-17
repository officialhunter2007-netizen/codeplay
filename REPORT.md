# CodePlay Teacher v2 — تقرير التسليم

## النشر الحالي

- الإنتاج: `https://vmi3256829.tail12d9a5.ts.net/` (Tailscale Funnel → `127.0.0.1:3002`).
- آخر commit تطبيقي منشور: `a146db3`، ثم وثائق/تقارير فقط إن وُجدت.
- المزود الفعلي: `deepseek` / `deepseek/deepseek-v4.1-flash-1214` عبر TokenRouter.
- الأعلام العشرة في `config/flags.json`: كلها `on`.
- قائمة الأخطاء المتبقية: `BLOCKERS.md`.
- القرارات: `DECISIONS.md`. التشغيل والتراجع: `RUNBOOK.md`. سجل النشر: `DEPLOY_LOG.md`.

## جدول البوابات G0–G8

| البوابة | الحالة | الأرقام الفعلية / الملاحظات |
|---|---|---|
| G0 | ✅ | 150 حالة ذهبية، خط أساس محفوظ: جذر صحيح 63.33%، unclassified 4.0%. الأعلام تعمل دون إعادة تشغيل عبر `FlagsStore`. لقطات المعلم 7/7. |
| G1 | ⚠️ جزئي | phantomLine1 = 0، و`cout >>` تشخيص واحد في الاختبارات. اختبار الطابور 100 متزامنBound + 20 متزامناً تحت 3 ثوانٍ ناجح على مستوى الخدمة؛ اختبار حمل HTTP حقيقي عبر Fastify لم يُنفذ. |
| G2 | ✅ | حالات صحيحة 25/25 دون تشخيص، hidden validClean 37/37، حالات التنصيص الكاذبة مغطاة بـLexer، والحالة المرجعية تُضاء `"عم"رو"` كاملة. |
| G3 | ✅ | Golden: 150/150 = 100% جذر صحيح، unclassified=0%، phantomLine1=0، forbidden=0، levelFailures=0. طفرات 3000: جذر 98.4%، unclassified 2.43%، fixOracle 98.25%. |
| G3b | ❌ | deterministic hidden سابقاً 44/150؛ live DeepSeek سابقاً 124/150 = 82.7% (<90%). اختبار الإزالة حسّن العدّ (المرجعية = 1)، لكن لم يُعد قياس H1 الحي الكامل بعد تبديل النموذج. H3 على 2000 طفرة: recall 36–38% وprecision 76–83% (تفصيل الجدول أدناه)؛ دون عتبات 90%/95%. |
| G4 | ⚠️ جزئي | اختبارات التحقق: 7/7؛ اختبارات الإزالة والعد: 20/20؛ teacher core: 44/44؛ سيناريوهات الموافقة/الرفض والـghost في `learning-flow` ناجحة. مصفوفة 12.8 الكاملة بما فيها endLine عبر Director HTTP لم تُختبر كاملة. |
| G5 | ✅ | Runtime 10/10 وlogic 5/5 في golden؛ لا رسالة «السطر 1» لأخطاء التشغيل. |
| G6 | ⚠️ جزئي | DeepSeek-V4.1-Flash-1214 على 20 حالة: modelVerified 95%، literal 100%، no-hallucination 100%، length 100%، fallback 5%، tokens 6566/9624؛ لكن rootAccuracy 90% (<95%) وP95 = 8047ms (>4s). اختبار اتساق التعليمات 3/3. |
| G7 | ⚠️ جزئي | اختبارات redaction/prompt/privacy 3/3 ناجحة، وأزيلت `partialLine/parsedActions` من سجل Fastify. لا اختبار مسح شامل لكل ملفات السجلات الحية/سياسة الاحتفاظ. |
| G8 | ❌ | golden + mutation + model-eval + visual 7/7 + 50 محادثة في `REVIEW_QUEUE.md`؛ ولكن مجموعة Playwright الكاملة (194) لم تُعد من البداية بعد آخر commits، ومراجعة الصور/المحادثات البشرية لم تكتمل. |

## قبل/بعد: الطفرات 2000 حسب k

القياس في `reports/mutation-quality.json`: 400 طفرة لكل k من 2 إلى 6. «قبل» يستخدم تجميع المعرّف فقط دون دمج/تصفية؛ «بعد» يستخدم التجميع حسب `id+line`، دمج `missing_semicolon/expected_*` مع الخطأ المعجمي، وتصفية المشاكل بمرشّحات الإصلاح. اختبار الإزالة والترجمة الفعلية مُغطى في 20 حالة تنصيص واختبارات Golden.

| k | Recall قبل | Recall بعد | Precision قبل | Precision بعد |
|---:|---:|---:|---:|---:|
| 2 | 48.88% | 36.63% | 52.91% | 80.11% |
| 3 | 47.17% | 36.25% | 54.48% | 82.62% |
| 4 | 48.50% | 38.31% | 54.53% | 78.66% |
| 5 | 46.10% | 38.10% | 54.40% | 75.96% |
| 6 | 45.67% | 38.17% | 55.83% | 76.19% |

النتيجة: precision تحسنت بوضوح، أما recall فانخفض لأن التصفية/الدمج يحذف أخطاء تابعة كانت تُحتسب داخل الـspans؛ عتبة H3 (recall ≥90% وprecision ≥95%) لم تتحقق.

## اختبار الإزالة والعدّ

- الحالة المرجعية `cout << "عم"رو";;`: `accepted=true`, `rounds=1`, `totalCount=1`, root=`stray_quote_inside_string@5`.
- الكود الخماسي: `accepted=true`, `rounds=1`, `totalCount=5`، الدفعات: steady=2، struggling=1، flying=4.
- اختبارات `QuoteCount.test.ts`: 20/20 حالة تنصيص ناجحة بعداختبار الإزالة، والعدد المعلن لا يزيد على الضروري.
- اختبارات الصياغة 1–20: 20/20 ناجحة؛ فعل الإصلاح: 1→أصلحه، 2→أصلحهما، 3–20→أصلحها، والعرض مرتب بالسطر مع بقاء أولوية الاختيار.

## اختبار الإنتاج الحقيقي (الكود الخماسي)

- Round 1 (steady): «قرأت كودك كله؛ وجدت 5 مواضع تحتاج مراجعة. لنبدأ بموضعين: في السطر 5 كلمة Cout غير معروفة؛ وفي السطر 9 علامة تنصيص في منتصف الكلمة. أصلحهما ثم شغّل.» → 5 highlights (2 glow، 3 soft).
- Round 2 بعد إصلاح Cout: «أصلحت كلمة Cout في السطر 5. بقي 4 مواضع؛ لنبدأ بموضعين: في السطر 6 كلمة cot غير معروفة؛ وفي السطر 9 علامة تنصيص في منتصف الكلمة. أصلحهما ثم شغّل.» → 4 highlights (2 glow، 2 soft).
- struggling: 5 مواضع، دفعة موضع واحد (1 glow، 4 soft)، ثم «أصلحت علامة التنصيص في السطر 9. بقي 4 مواضع...» وفعل «أصلحه».
- flying: 5 مواضع، دفعة 4 (4 glow، 1 soft)، ثم «أصلحت كلمة Cout في السطر 5. بقي 4 مواضع...» وفعل «أصلحها».
- في كل الحالات: نص اللوحة = نص TeacherDecision، والنص القديم غير موجود، والمترجم الخام داخل «تفاصيل تقنية» مغلقة ومنقّاة.

## اللقطات

- [reference.png](test-results/production-smoke/reference.png)
- [valid.png](test-results/production-smoke/valid.png)
- [stream-direction.png](test-results/production-smoke/stream-direction.png)
- [capital-cout.png](test-results/production-smoke/capital-cout.png)
- [division-zero.png](test-results/production-smoke/division-zero.png)
- [cin.png](test-results/production-smoke/cin.png)
- [mobile-390-reference.png](test-results/production-smoke/mobile-390-reference.png)
- [multi-round1.png](test-results/production-smoke/multi-round1.png)
- [multi-round2.png](test-results/production-smoke/multi-round2.png)
- [multi-struggling-round1.png](test-results/production-smoke/multi-struggling-round1.png)
- [multi-struggling-round2.png](test-results/production-smoke/multi-struggling-round2.png)
- [multi-flying-round1.png](test-results/production-smoke/multi-flying-round1.png)
- [multi-flying-round2.png](test-results/production-smoke/multi-flying-round2.png)

ملاحظة: ملفات الصور محفوظة وتم التحقق من وجودها ومقاسها ونتائج DOM المرتبطة بها، لكن بيئة النموذج الحالية لا تدعم إدخال الصور بصرياً، لذلك تبقى مراجعة الصور البشرية مطلوبة قبل الإطلاق النهائي.

## محادثات المراجعة

- `REVIEW_QUEUE.md`: 50 محادثة كاملة (25 مفردة + 25 متعددة الأخطاء)، أنواع طلاب مختلفة (struggling/steady/flying)، مع الحالة PENDING HUMAN REVIEW.
- لا تحتوي أي بيانات طلاب حقيقية؛ مولدة من golden والطفرات الاصطناعية.
