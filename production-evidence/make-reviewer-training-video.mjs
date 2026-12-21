import { chromium } from '../node_modules/@playwright/test/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const outDir = path.resolve('test-results/reviewer-training-slides');
const outVideo = path.resolve('production-evidence/reviewer-training-video.mp4');
fs.mkdirSync(outDir, { recursive: true });
const slides = [
  {
    d: 12, kicker: 'CodePlay · تدريب المدققين', title: 'دليل المدققين في CodePlay',
    lead: 'كيف تعمل جلسة المراجعة، ماذا تُسجَّل، وكيف تصل ملاحظاتك إلى المشرف — خطوة بخطوة.',
    chips: ['13 فصلاً', '≈ 3:20 دقيقة', 'للمدققين والمشرفين'],
  },
  {
    d: 16, kicker: 'الفصل 1 من 12', title: 'دورك كمدقق',
    points: [
      'تستخدم المنصة كطالب حقيقي: تتعلّم، تخطئ، تصلح، وتلاحظ كل تفصيل في الواجهة والمعلم.',
      'تكتشف العيوب بدقة وتوثّقها: ماذا فعلت؟ ماذا توقعت؟ ماذا حدث فعلاً؟',
      'تختبر التحديات على الكمبيوتر والهاتف، وتجرب الأسئلة والبطاقات والتدخل.',
      'تحافظ على الخصوصية: لا بيانات طلاب حقيقية، ولا مشاركة لكلمات المرور أو الفيديوهات.',
    ],
    callout: 'المدقق يرى المنصة بعين الطالب، ويكتب ملاحظاته بعين الفاحص.',
  },
  {
    d: 16, kicker: 'الفصل 2 من 12', title: 'أول دخول للرابط: خياران واضحان',
    columns: [
      { title: 'الدخول كمدقق', tone: 'gold', lines: ['كلمة مرور حساب المدقق التي تصلك من المشرف.', 'تبدأ جلسة مراجعة مسجّلة (شاشة + أحداث + صوت اختياري).', 'يظهر شريط المدقق وأزرار البلاغات والميكروفون.'] },
      { title: 'الدخول كطالب', tone: 'blue', lines: ['جلسة تعلّم عادية بدون كلمة مرور مدقق.', 'لا يوجد تسجيل للشاشة ولا للصوت نهائياً.', 'لا شريط مدقق ولا زر ميكروفون.'] },
    ],
    callout: 'جلسات الطلاب غير مسجّلة إطلاقاً • جلسات المدققين هي وحدها التي تُسجَّل وتُحفظ للمشرف.',
  },
  {
    d: 16, kicker: 'الفصل 3 من 12', title: 'ماذا يُسجَّل في جلسة المدقق؟',
    points: [
      'تسجيل DOM خفيف (rrweb) يعيد بناء الصفحة والأحداث إلى فيديو MP4 واضح.',
      'أحداث الجلسة: الدخول والخروج، الانتقال بين الصفحات والمشاهد، الأسئلة، البلاغات.',
      'مؤشرات النشاط: نشاط حقيقي، خمول، إخفاء التبويب، مع طوابع زمنية دقيقة.',
      'الصوت: يبدأ فقط عندما تضغط زر «تسجيل صوتي»، ويُدمج في الفيديو النهائي.',
    ],
    diagram: ['الشاشة (rrweb)', 'أحداث الجلسة', 'صوت المدقق (اختياري)'],
    callout: 'لا نلتقط كاميرا ولا شاشة سطح المكتب ولا ملفات جهازك — فقط ما يحدث داخل المنصة.',
  },
  {
    d: 14, compact: true, kicker: 'الفصل 4 من 12', title: 'التسجيل يبدأ ويتوقف بذكاء',
    steps: [
      ['الدخول كمدقق', 'يبدأ تسجيل الشاشة والأحداث تلقائياً.'],
      ['خمول 10 ثوانٍ', 'يُقطع الجزء الخامل من الفيديو حتى لا يضيع وقت المشرف.'],
      ['عودة النشاط', 'يستأنف التسجيل من جديد.'],
      ['10 دقائق خمول/إخفاء', 'يُنهى التسجيل تلقائياً ويُحوَّل إلى MP4.'],
      ['تسجيل الخروج', 'تنتظر المنصة حفظ آخر الأحداث ثم تُتمّ الجلسة.'],
    ],
    callout: 'أفضل ممارسة: اعمل بشكل متصل، وعند الانتهاء اضغط «خروج» وانتظر لحظة حتى يُحفظ الفيديو.',
  },
  {
    d: 14, kicker: 'الفصل 5 من 12', title: 'شريط المدقق: أدواتك أثناء الجلسة',
    rows: [
      ['إبلاغ عن عيب', 'اختر النوع (واجهة / شرح المعلم / أداء / سلوك غير متوقع / أخرى)، اكتب الخطوات والنتيجة المتوقعة والملاحظة. تُرسل الصفحة والمشهد تلقائياً.'],
      ['حذف تقدمي', 'يمسح تقدّمك المحلي فقط لتجربة التحدي من البداية، ولا يحذف بلاغاتك أو تسجيلاتك.'],
      ['تسجيل الخروج', 'ينهي الجلسة ويُثبّت الفيديو والملاحظات قبل مغادرة الحساب.'],
    ],
    callout: 'البلاغ الجيد يذكر خطوات إعادة الإنتاج بدقة، لا مجرد «هناك خطأ».',
  },
  {
    d: 16, kicker: 'الفصل 6 من 12', title: 'تسجيل صوتك داخل الفيديو',
    steps: [
      ['اضغط «تسجيل صوتي»', 'الزر ظاهر أسفل يسار الشاشة للمدقق فقط أثناء التسجيل.'],
      ['اسمح للميكروفون', 'سيطلب المتصفح الإذن مرة واحدة.'],
      ['تحدّث بوضوح', 'اشرح ملاحظتك أو الخطوات التي تجربها؛ يمكنك الإيقاف والعودة متى شئت.'],
      ['اضغط «إيقاف الصوت»', 'تُرفع المقاطع بالتسلسل وتُدمج AAC داخل نفس فيديو MP4 بإزاحة زمنية دقيقة.'],
    ],
    callout: 'استخدم الصوت لشرح ما لا يكفي النص لبيانه أثناء المراجعة، ولا يسجّل الميكروفون شيئاً قبل ضغط الزر.',
  },
  {
    d: 18, kicker: 'الفصل 7 من 12', title: 'كيف تراجع التحدي كطالب حقيقي؟',
    points: [
      'ابدأ التحدي واتبع تمهيد المعلم وجولته: المحرر، زر التشغيل، لوحة النتيجة، حقل «اسأل عمرو».',
      'عدّل الكود بنفسك؛ جرّب أخطاء مقصودة: فاصلة منقوطة ناقصة، اقتباس ناقص، خطأ في اسم دالة أو نوع متغير.',
      'اضغط «تشغيل» ولاحظ: هل شرح المعلم الخطأ بدقة؟ هل أبرز الموضع الصحيح دون تعتيم؟',
      'اختبر بطاقة سؤال المعلم وبطاقة التدخل بعد تكرار الخطأ، وتأكد أن الإصلاح يعدّل النطاق الخاطئ فقط بحركة واضحة.',
      'بدّل بين الكمبيوتر والهاتف (390px و360px) وتحقق من عدم وجود تمرير أفقي أو قصّ أو أزرار صغيرة.',
      'اكتب أسئلة للمعلم، ثم وثّق كل ملاحظة في «إبلاغ عن عيب» بالخطوات والنتيجة المتوقعة والملاحظة.',
    ],
    callout: 'لا تكتفِ بالتجربة السريعة: جرّب النجاح والفشل، السؤال، التدخل، والهاتف.',
  },
  {
    d: 14, kicker: 'الفصل 8 من 12', title: 'بطاقات المعلم وسلوك التدخل',
    columns: [
      { title: 'بطاقة سؤال', tone: 'blue', lines: ['تظهر بعد انتهاء شرح المعلم.', 'تحتوي خيارات محدودة وإجابة صحيحة.', 'عند اختيارك يعلّق المعلم على إجابتك ثم يكمل.'] },
      { title: 'بطاقة تدخل', tone: 'gold', lines: ['لا تظهر قبل فشل محاولتين على الأقل.', 'تسأل: «هل تسمح لي أن أتدخل؟».', 'عند الموافقة يعدّل المعلم النطاق الخاطئ فقط بحركة حرف-بحرف، وعند الرفض يكتفي بتلميح.'] },
    ],
    callout: 'كمدقق سجّل: هل ظهرت البطاقة في时机 الصحيح؟ هل كان الإصلاح نطاقياً؟ هل احترم المعلم رفض الطالب؟',
  },
  {
    d: 18, kicker: 'الفصل 9 من 12', title: 'ماذا يرى المشرف عن جلستك؟',
    points: [
      'لوحة المؤسس تعرض لكل مدقق: وقت الدخول، مدة النشاط الحقيقي، الخمول، الإخفاء، وعدد الأفعال.',
      'شريط زمني للجلسة وأحداثها: تعديل الكود، التشغيل، الأسئلة، المشاهد، البلاغات، دون عرض كود الطالب الخام.',
      'الأسئلة التي أرسلتها للمعلم والبلاغات المصنفة مع الصفحة والمشهد، لدراسة العيوب وترتيب أولويات الإصلاح.',
      'الفيديوهات المسجلة تُحفظ على الخادم في مجلد recordings بصيغة MP4 مع ملف JSON للبيانات الوصفية.',
      'إذا سجلت صوتك يظهر مسار صوت AAC داخل نفس ملف MP4 مع إزاحة زمنية صحيحة.',
    ],
    callout: 'كل ما تكتبه أو تسجله مرتبط بجلستك واسمك ووقته؛ الدقة في التوثيق تساوي قيمة المراجعة.',
  },
  {
    d: 14, kicker: 'الفصل 10 من 12', title: 'الخصوصية والقواعد المهنية',
    points: [
      'استخدم بيانات وكلمات وأكواداً اصطناعية فقط في التجارب والبلاغات.',
      'لا تشارك كلمة مرور المدقق، ولا تترك جهازك مفتوحاً على حسابك.',
      'لا تسجل شاشتك يدوياً ولا ترفع الفيديوهات خارج المنصة؛ التسجيل الرسمي يتم من المنصة وحدها.',
      'احترم خصوصية الطلاب: جلساتهم لا تُسجَّل، ولا تُدرج أي بيانات حقيقية في الأسئلة أو البلاغات.',
      'اكتب ملاحظات موضوعية قابلة للتحقق، وابتعد عن الأحكام العامة.',
    ],
    callout: 'المدقق الموثوق يلتزم بالخصوصية والوضوح؛ فقيمة المنصة تبدأ من ثقة الطالب.',
  },
  {
    d: 16, kicker: 'الفصل 11 من 12', title: 'قائمة تحقق سريعة',
    columns: [
      { title: 'قبل البدء', tone: 'blue', lines: ['ادخل كمدقق بكلمتك.', 'تأكد من ظهور شريط المدقق وزر الميكروفون.', 'اختر تحدياً وابدأ من التمهيد.'] },
      { title: 'أثناء الجلسة', tone: 'gold', lines: ['جرّب أخطاء متعددة ثم أصلحها.', 'اختبر الأسئلة، البطاقات، التدخل، الهاتف.', 'فعّل الصوت عند الحاجة لشرح ملاحظة.', 'أرسل بلاغاً لكل عيب بالخطوات.'] },
      { title: 'بعد الجلسة', tone: 'green', lines: ['اضغط «خروج» وانتظر حفظ الجلسة.', 'تأكد أن البلاغات وصلت.', 'راجع أن الفيديو ظهر في سجلات المشرف.'] },
    ],
  },
  {
    d: 14, kicker: 'الفصل 12 من 12', title: 'الخلاصة',
    points: [
      'تدخل كمدقق → تبدأ التسجيلات تلقائياً.',
      'تجرب التحدي كطالب وتلاحظ الواجهة والمعلم والأدوات.',
      'تسجل صوتك عند الحاجة ليظهر في الفيديو نفسه.',
      'ترسل بلاغات دقيقة، ثم تخرج لتُحفظ جلستك للمشرف.',
    ],
    callout: 'شكراً لك — مراجعتك الدقيقة تجعل CodePlay أفضل لكل طالب.',
  },
];

const css = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 1920px; height: 1080px; overflow: hidden; direction: rtl; }
  body { font-family: "IBM Plex Sans Arabic", "DejaVu Sans", sans-serif; color: #eaf2ff;
    background: radial-gradient(1100px 700px at 88% 4%, rgba(124,196,255,.22), transparent 60%),
                radial-gradient(900px 650px at 4% 100%, rgba(45,212,191,.12), transparent 55%),
                #07111f; }
  .slide { position: relative; width: 1920px; height: 1080px; padding: 78px 96px 110px; display: flex; flex-direction: column; }
  .topbar { display: flex; justify-content: space-between; align-items: center; color: #9fb8d6; font-size: 26px; }
  .brand { display: flex; align-items: center; gap: 14px; direction: ltr; font-family: "DejaVu Sans Mono", monospace; font-weight: 700; font-size: 34px; color: #eaf2ff; }
  .brand i { width: 46px; height: 46px; border-radius: 12px; background: linear-gradient(135deg,#38bdf8,#22c1a3); display: inline-block; }
  .kicker { color: #7cc4ff; font-weight: 600; font-size: 28px; letter-spacing: .3px; }
  h1 { margin: 120px 0 24px; font-size: 96px; line-height: 1.15; font-weight: 700; }
  h2 { margin: 42px 0 36px; font-size: 70px; line-height: 1.2; font-weight: 700; }
  .lead { font-size: 40px; line-height: 1.7; color: #d6e5f7; max-width: 1480px; }
  .chips { display: flex; gap: 18px; margin-top: 56px; flex-wrap: wrap; }
  .chip { padding: 14px 30px; border-radius: 999px; border: 1px solid #28506f; background: rgba(14,33,54,.85); color: #bfe0ff; font-size: 30px; font-weight: 600; }
  .points { margin: 0; padding: 0; list-style: none; display: grid; gap: 24px; }
  .points li { position: relative; padding-right: 58px; font-size: 36px; line-height: 1.65; color: #e2edf9; }
  .points li::before { content: ''; position: absolute; right: 4px; top: 20px; width: 18px; height: 18px; border-radius: 50%; background: #7cc4ff; box-shadow: 0 0 0 7px rgba(124,196,255,.16); }
  .callout { margin-top: auto; padding: 26px 34px; border-radius: 18px; border: 1px solid #28506f; background: linear-gradient(135deg, rgba(12,35,57,.95), rgba(8,25,43,.95)); color: #d9ecff; font-size: 34px; line-height: 1.6; border-right: 8px solid #f5c451; }
  .columns { display: grid; grid-template-columns: 1fr 1fr; gap: 34px; margin-top: 12px; }
  .columns.three { grid-template-columns: 1fr 1fr 1fr; }
  .col { padding: 34px 36px; border-radius: 22px; background: rgba(10,27,45,.92); border: 1px solid #1f3d59; min-height: 430px; }
  .col h3 { margin: 0 0 22px; font-size: 42px; }
  .col.gold { border-top: 6px solid #f5c451; } .col.blue { border-top: 6px solid #7cc4ff; } .col.green { border-top: 6px solid #34d399; }
  .col ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 18px; }
  .col li { font-size: 32px; line-height: 1.6; color: #dfeafa; padding-right: 26px; position: relative; }
  .col li::before { content:''; position:absolute; right: 0; top: 18px; width: 10px; height: 10px; border-radius: 50%; background:#7cc4ff; }
  .diagram { display: flex; align-items: center; justify-content: center; gap: 22px; margin: 26px 0 0; flex-wrap: wrap; }
  .diagram .box { padding: 26px 30px; border-radius: 16px; background: #0d2238; border: 1px solid #2a4d6d; font-size: 32px; font-weight: 600; }
  .diagram .arrow { color: #7cc4ff; font-size: 42px; }
  .steps { display: grid; gap: 18px; margin-top: 6px; }
  .step { display: grid; grid-template-columns: 68px 1fr; gap: 22px; align-items: start; padding: 20px 26px; border-radius: 16px; background: rgba(10,27,45,.85); border: 1px solid #1f3d59; }
  .step .num { width: 54px; height: 54px; border-radius: 14px; display: grid; place-items: center; background: #7cc4ff; color: #06213a; font-weight: 700; font-size: 32px; }
  .step strong { display: block; font-size: 34px; margin-bottom: 4px; }
  .step span { font-size: 30px; color: #c9dbef; line-height: 1.5; }
  .rows { display: grid; gap: 22px; }
  .rowcard { display: grid; grid-template-columns: 300px 1fr; gap: 26px; align-items: center; padding: 28px 32px; border-radius: 18px; background: rgba(10,27,45,.9); border: 1px solid #1f3d59; }
  .rowcard b { font-size: 38px; color: #7cc4ff; }
  .rowcard span { font-size: 32px; line-height: 1.55; color: #e0ecfa; }
  .footer { position: absolute; left: 96px; right: 96px; bottom: 42px; display: flex; align-items: center; gap: 22px; color: #8ca8c6; font-size: 24px; }
  .progress { flex: 1; height: 6px; border-radius: 99px; background: rgba(124,196,255,.16); overflow: hidden; }
  .progress i { display: block; height: 100%; background: linear-gradient(90deg,#38bdf8,#22c1a3); }
  .footer .chapter { font-weight: 600; color: #b6d4f1; }
  .footer .brandmini { direction: ltr; font-family: "DejaVu Sans Mono", monospace; font-weight: 700; }

  .slide.compact h2 { margin: 20px 0 18px; font-size: 58px; }
  .slide.compact .steps { gap: 10px; }
  .slide.compact .step { padding: 12px 20px; grid-template-columns: 52px 1fr; gap: 16px; }
  .slide.compact .step .num { width: 44px; height: 44px; font-size: 26px; border-radius: 11px; }
  .slide.compact .step strong { font-size: 29px; margin-bottom: 2px; }
  .slide.compact .step span { font-size: 25px; line-height: 1.4; }
  .slide.compact .callout { font-size: 27px; padding: 16px 26px; margin-top: 16px; }
  .slide.compact .topbar { font-size: 22px; }

`;

const htmlFor = (slide, index) => {
  const progress = Math.round(((index + 1) / slides.length) * 100);
  const kicker = String(slide.kicker ?? '').replace('من 12', `من ${slides.length}`);
  let body = '';
  if (index === 0) {
    body = `<div class="kicker">${kicker}</div><h1>${slide.title}</h1><div class="lead">${slide.lead}</div>
      <div class="chips">${slide.chips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>`;
  } else {
    body = `<div class="kicker">${kicker}</div><h2>${slide.title}</h2>`;
    if (slide.points) body += `<ul class="points">${slide.points.map((p) => `<li>${p}</li>`).join('')}</ul>`;
    if (slide.columns) body += `<div class="columns ${slide.columns.length === 3 ? 'three' : ''}">${slide.columns.map((col) => `<div class="col ${col.tone ?? ''}"><h3>${col.title}</h3><ul>${col.lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>`).join('')}</div>`;
    if (slide.diagram) body += `<div class="diagram">${slide.diagram.map((b, i) => `${i ? '<span class="arrow">←</span>' : ''}<div class="box">${b}</div>`).join('')}</div>`;
    if (slide.steps) body += `<div class="steps">${slide.steps.map((s, i) => `<div class="step"><div class="num">${i + 1}</div><div><strong>${s[0]}</strong><span>${s[1]}</span></div></div>`).join('')}</div>`;
    if (slide.rows) body += `<div class="rows">${slide.rows.map((r) => `<div class="rowcard"><b>${r[0]}</b><span>${r[1]}</span></div>`).join('')}</div>`;
    if (slide.callout) body += `<div class="callout">${slide.callout}</div>`;
  }
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head><body>
    <div class="slide${slide.compact ? ' compact' : ''}">
      <div class="topbar"><div class="brand"><i></i>CodePlay.</div><div>دليل المدققين · المراجعة الرسمية</div></div>
      ${body}
      <div class="footer"><span class="brandmini">CodePlay.</span><span class="chapter">الفصل ${index + 1} من ${slides.length}</span><div class="progress"><i style="width:${progress}%"></i></div><span>${progress}%</span></div>
    </div></body></html>`;
};

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
for (let i = 0; i < slides.length; i += 1) {
  await page.setContent(htmlFor(slides[i], i), { waitUntil: 'load' });
  await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready; });
  await page.waitForTimeout(250);
  const clip = await page.evaluate(() => { const el = document.querySelector('.slide'); const r = el.getBoundingClientRect(); return { height: document.documentElement.scrollHeight, overflow: el.scrollHeight > el.clientHeight + 2 }; });
  await page.screenshot({ path: path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.png`) });
  console.log(`slide ${i + 1}/${slides.length} duration=${slides[i].d}s overflow=${clip.overflow}`);
}
await browser.close();

const args = ['-y', '-hide_banner', '-loglevel', 'error'];
slides.forEach((slide, i) => {
  args.push('-loop', '1', '-t', String(slide.d), '-framerate', '10', '-i', path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.png`));
});
const filters = slides.map((slide, i) => {
  const fadeOutStart = Math.max(0, slide.d - 0.35);
  return `[${i}:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=10,format=yuv420p,fade=t=in:st=0:d=0.35,fade=t=out:st=${fadeOutStart}:d=0.35[v${i}]`;
}).join(';');
const concat = `${slides.map((_, i) => `[v${i}]`).join('')}concat=n=${slides.length}:v=1:a=0[out]`;
args.push('-filter_complex', `${filters};${concat}`, '-map', '[out]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outVideo);
console.log('encoding', outVideo);
execFileSync('ffmpeg', args, { stdio: 'inherit', timeout: 20 * 60_000 });
console.log('done', fs.statSync(outVideo).size);
