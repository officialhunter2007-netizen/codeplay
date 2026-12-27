# ربط التحدي الثاني (لـ Claude Code)

الفرع: `claude/first-challenge-beginner-journey` فقط.
**ممنوع:** أي تغيير في التصميم أو الواجهة، وأي زر أو عنصر جديد.

1. انسخ `variablesLesson.ts` إلى `src/lesson/`.
2. في `server/modelTeacher.ts`: وجّه `challengeBrief.id === 'variables'` إلى `advanceVariables` بالمنطق نفسه المستعمل للتحدي الأول (askModel، المراقبة، الرسالة البديلة). لا يكشف النموذج جواب سؤال لم يُجب.
3. في `src/screens/LessonScreen.tsx`: عامل `variables` كدرس مُدار مثل `first-word` (الحفظ والاستئناف، البطاقة، زر التشغيل `variablesRunAllowed`، عدد المراحل، الإكمال والنجوم).
4. في `src/engine/modelTeacher.ts`: لا ترسل مشاهد `variables.ts` القديمة للنموذج.
5. اكتب اختباراً يمشي المشاهد العشرين، ثم `npx tsc --noEmit && npm test`.
6. تحقق بصرياً بـ Playwright على 1366×768 و390×844 و360×640 بلقطة لكل مشهد ومرحلة: اتجاه الكود داخل النص العربي، طول رسائل المعلم على الهاتف، بطاقة الأربعة خيارات (المشهدان 7 و12)، وعدم قصّ أو تمرير أفقي.
