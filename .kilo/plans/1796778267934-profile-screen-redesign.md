# خطة إعادة تصميم خانة المعلم — تنظيف المساحة

## الهدف
إزالة `CoachHeader` كـ block منفصل، ودمج صورة رامز مباشرة مع منطقة الرسالة. المساحة كلها تصبح للمحتوى.

## المشكلة الحالية

```
┌─────────────────────────────────┐  ← coach-shell
│ [avatar 56px] رامز  معلم  •يشرح  [⋯] │  ← coach-header (يأخذ ~72px ثابت)
├─────────────────────────────────┤
│ [task-card?]                    │
│ [history]                       │  ← coach-conversation (المساحة المفيدة)
│ [الرسالة الحالية]               │
│ [interaction/choices]           │
├─────────────────────────────────┤
│ [◀] [لا أفهم] [التالي ▶]       │  ← coach-actions
├─────────────────────────────────┤
│ [صندوق السؤال — أحياناً]       │  ← coach-ask
└─────────────────────────────────┘
```

**المشكلة:** `coach-header` يستهلك ~72px ثابتة لعناصر ديكورية (الاسم + الوصف + badge).

## الحل — دمج الصورة مع الرسالة

```
┌─────────────────────────────────┐  ← coach-shell
│ [task-card?]                    │
│ [history]                       │  ← coach-conversation (أوسع الآن)
│ ┌──────────────────────────────┐│
│ │[avatar 32px] الشرح   [•يشرح] ││  ← coach-message-card (header مدمج)
│ │                              ││
│ │ نص الرسالة يظهر هنا...▌      ││
│ └──────────────────────────────┘│
│ [interaction/choices]           │
├─────────────────────────────────┤
│ [◀] [لا أفهم] [التالي ▶]  [⋯] │  ← coach-actions (زر القائمة انتقل هنا)
├─────────────────────────────────┤
│ [صندوق السؤال — أحياناً]       │  ← coach-ask
└─────────────────────────────────┘
```

## التغييرات المطلوبة

### 1. `CoachMessage.tsx` — إضافة avatar و badge مدمجَين
- إضافة prop اختياري: `emotion: Emotion`، `status: CoachStatus`
- أعلى البطاقة: صف أفقي صغير يحتوي `<RamezAvatar compact />` (32px) + label "الشرح" + badge الحالة
- **لا header خارجي**

### 2. `CoachConversation.tsx` — تمرير الـ props الجديدة
- تمرير `emotion` و `status` إلى `<CoachMessage>`
- تعديل الـ interface لاستقبالهما

### 3. `TeacherLayer.tsx` — تمرير الـ props للأسفل
- تمرير `emotion` و `machine.status` إلى `<CoachConversation>`

### 4. `CoachHeader.tsx` — إزالة الـ render الكامل
- لا يُعرض `<CoachHeader>` داخل `TeacherLayer.tsx`
- الملف يبقى (لا يُحذف) لكن لا يُستخدم

### 5. `CoachActions.tsx` — نقل زر القائمة
- إضافة prop اختياري: `menu?: ReactNode`
- يظهر زر القائمة في أقصى اليسار من شريط الأدوات (بعد زر السابق أو بدلاً منه حين لا يوجد)

### 6. `TeacherLayer.tsx` — تعديل استدعاء CoachActions
- تمرير `menu={<CoachMenu ... />}` إلى `CoachActions`
- إزالة `<CoachHeader>` من الـ render

### 7. `src/styles/coach.css` — تعديلات CSS فقط

**إزالة:**
```css
/* coach-header block كاملاً */
.coach-header { ... }
.coach-identity { ... }
.coach-avatar-frame { ... }
.coach-identity-copy { ... }
.coach-status { ... }
/* إزالة grid-template-areas 'header' */
```

**تعديل grid:**
```css
.teacher-layer.coach-shell {
  grid-template-rows: minmax(0, 1fr) auto auto;
  grid-template-areas: 'conversation' 'actions' 'ask';
}
```

**تعديل coach-message-card:**
```css
/* إضافة header داخلي للبطاقة */
.coach-message-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.coach-message-avatar {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border-radius: var(--radius-circle);
  overflow: hidden;
  border: 1.5px solid color-mix(in srgb, var(--primary) 30%, transparent);
}
.coach-message-meta .coach-status {
  margin-inline-start: auto;
  /* نفس styles الحالية */
}
```

**تعديل coach-actions لاستيعاب زر القائمة:**
```css
.coach-actions {
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  /* العمود الأخير لزر القائمة */
}
```

## الملفات المتأثرة

| الملف | نوع التغيير |
|---|---|
| `src/components/coach/CoachMessage.tsx` | إضافة avatar + badge مدمجَين |
| `src/components/coach/CoachConversation.tsx` | تمرير emotion + status |
| `src/components/coach/CoachActions.tsx` | إضافة prop للقائمة |
| `src/components/TeacherLayer.tsx` | إزالة CoachHeader، تمرير props جديدة |
| `src/styles/coach.css` | حذف header styles، تعديل grid، إضافة message-meta styles |

**لا يتغير:**
- `CoachHeader.tsx` — يبقى لكن لا يُستخدم (لا حذف)
- `CoachMenu.tsx` — يبقى كما هو بالكامل
- `CoachAsk.tsx` — لا تغيير
- `CoachSheet.tsx` — لا تغيير
- `CoachConversation` - تاريخ الرسائل، collapsed preview، behavior — كل شيء يبقى

## حالات edge تحتاج تحقق

1. **`is-sheet-collapsed`** (موبايل): الـ `coach-collapsed-preview` يستخدم avatar + اسم رامز مستقل بالفعل — لا تأثير
2. **`is-sheet-peek`** (موبايل): يُخفي `coach-header` حالياً، يُخفي `coach-ask` — مع الحذف، فقط grid يتغير
3. **`forceExpanded`**: لا يتعلق بالـ header، لا تأثير
4. **Badge الحالة `coach-status`**: ينتقل داخل `coach-message-card`، يبقى يعمل بنفس data-coach-status

## التحقق

بعد التنفيذ:
- [ ] تشغيل `npm run dev` والتأكد أن شاشة الدرس تعمل
- [ ] التأكد أن avatar رامز يظهر صغيراً (32px) بجانب label البطاقة
- [ ] التأكد أن badge الحالة يتغير ("يشرح" / "ينتظر" / ...)
- [ ] التأكد أن زر القائمة (⋯) يعمل من شريط الأدوات
- [ ] اختبار على موبايل (collapsed / peek / expanded)
- [ ] `npm run build` بلا أخطاء TypeScript
