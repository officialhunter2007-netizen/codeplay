import { ArrowRight, Award, BookOpenCheck, Check, Code2, Flame, Medal, Moon, Search, Star, Sun, Trophy, UserRound, Volume2, VolumeX } from 'lucide-react';
import Logo from '../components/Logo';
import { getWorldPack } from '../packs';
import { journeyRegions } from '../journeyRegions';
import '../styles/sky-theme.css';
import '../styles/profile-theme.css';
import MobileNav from '../components/MobileNav';
import { ar } from '../i18n/ar';
import { useProgressStore, useTotalStars } from '../store/useProgressStore';

const conceptDetails: Record<string, { title: string; example: string; description: string }> = {
  'static-members': { title: 'بيانات مشتركة بين الكائنات', example: 'static int deviceCount;', description: 'جعلت لكل الفئة عداداً واحداً مشتركاً ووصلت إليه باسم الفئة.' },
  'enum-states': { title: 'حالات بأسماء واضحة', example: 'enum Status { Pending, InProgress, Completed };', description: 'مثلت حالات الطلب بأسماء واضحة بدل الأرقام المبهمة.' },
  'init-list-syntax': { title: 'قائمة التهيئة', example: 'Product(string n) : name(n) { }', description: 'هيّأت الأعضاء أثناء إنشاء الكائن.' },
  'init-order': { title: 'ترتيب التهيئة', example: 'Rectangle(int w, int h) : width(w), height(h) { }', description: 'رتبت القائمة كترتيب الأعضاء.' },
  'init-const': { title: 'تهيئة عضو ثابت', example: 'Product(int id) : productId(id) { }', description: 'أعطيت العضو الثابت قيمته عند الإنشاء.' },
  'init-list-project': { title: 'سجلات أجهزة ثابتة الأرقام', example: 'Device d1(101, "Laptop", 50);', description: 'بنيت فئة كاملة بقائمة التهيئة.' },
  'constructor-default': { title: 'مُنشئ دون معاملات', example: 'MaintenanceRequest() { status = "New"; }', description: 'جهّزت الكائن لحظة إنشائه.' },
  'constructor-params': { title: 'مُنشئ بمعاملات', example: 'MaintenanceRequest first("Printer", "Waiting");', description: 'مررت بيانات الكائن عند إنشائه.' },
  'constructor-overload': { title: 'تعدد المُنشئات', example: 'MaintenanceRequest request;', description: 'أنشأت الكائن بطريقتين.' },
  'constructors-project': { title: 'نظام بلاغات بالمُنشئات', example: 'MaintenanceRequest b("Router", "New");', description: 'بنيت برنامجك وفسرت اختيار المُنشئ.' },
  'objvec-create': { title: 'مجموعة من الكائنات', example: 'vector<Employee> employees;', description: 'خزنت كائنات في مجموعة واحدة.' },
  'objvec-loop': { title: 'تقرير لكل الكائنات', example: 'employees[i].showData();', description: 'عرضت الجميع بحلقة واحدة.' },
  'objvec-search': { title: 'البحث عن كائن', example: 'employees[i].getName() == searchName', description: 'وجدت كائناً ببياناته.' },
  'objvec-update': { title: 'تعديل كائن محدد', example: 'employees[i].setSalary(1100);', description: 'عدّلت كائناً دون غيره.' },
  'objvec-project': { title: 'تقرير بشرط', example: 'employees[i].getSalary() > 800', description: 'بنيت تقريراً من مجموعة كائنات.' },
  'oop-data-ops': { title: 'البيانات وعملياتها', example: 'struct ثم دوال', description: 'ميّزت بين بيانات الشيء والعمليات عليه.' },
  'oop-class': { title: 'تعريف فئة', example: 'class ServiceRequest { };', description: 'عرّفت نوعاً يجمع ما يخص الطلب.' },
  'oop-object': { title: 'إنشاء كائنات', example: 'ServiceRequest request1;', description: 'أنشأت كائنات لكل منها بياناته.' },
  'oop-method': { title: 'دالة العضو', example: 'request1.printDetails();', description: 'جعلت الكائن ينفذ عملياته.' },
  'oop-encapsulation': { title: 'التغليف', example: 'private:', description: 'حميت البيانات وتحكمت في تعديلها.' },
  'oop-project': { title: 'نظام من فئة', example: 'changeStatus("Completed")', description: 'بنيت سجل طلبات واختبرته.' },
  'file-need': { title: 'لماذا نحفظ', example: 'int total = 0;', description: 'عرفت أن بيانات التشغيل لا تبقى بعده.' },
  'file-write': { title: 'الكتابة في ملف', example: 'ofstream report("daily_sales.txt");', description: 'حفظت نتيجة محسوبة في ملف.' },
  'file-read': { title: 'القراءة من ملف', example: 'report >> total;', description: 'استرجعت قيمة محفوظة إلى متغير.' },
  'file-values': { title: 'قراءة السجلات', example: 'while (file >> name >> amount)', description: 'قرأت قيماً متتابعة بترتيبها.' },
  'file-check': { title: 'التحقق من فتح الملف', example: 'if (!file.is_open())', description: 'منعت القراءة حين لا يُفتح الملف.' },
  'file-project': { title: 'حفظ ثم استرجاع', example: 'ofstream ثم ifstream', description: 'بنيت برنامجاً يحفظ وآخر يسترجع.' },
  'text-vs-number': { title: 'النص أم الرقم', example: 'string phone = "0501234567";', description: 'اخترت النوع بحسب ما ستفعله بالقيمة.' },
  'text-length': { title: 'طول النص', example: 'shelfCode.length()', description: 'عددت أحرف النص وتحققت منها.' },
  'text-index': { title: 'حرف بموقعه', example: 'code[0]', description: 'وصلت إلى حرف محدد بالعدّ من صفر.' },
  'text-substr': { title: 'قصّ جزء من النص', example: 'code.substr(4, 4)', description: 'حددت البداية وعدد الأحرف.' },
  'text-find': { title: 'البحث داخل النص', example: 'msg.find("damaged") != string::npos', description: 'عرفت هل الكلمة موجودة.' },
  'text-update': { title: 'تصحيح حرف', example: "code[0] = 'E';", description: 'غيّرت حرفاً واحداً في موقعه.' },
  'text-append': { title: 'الإضافة إلى نص', example: 'note += " - Call";', description: 'أضفت دون أن تفقد القديم.' },
  'text-getline': { title: 'قراءة سطر كامل', example: 'getline(cin, address);', description: 'استقبلت نصاً فيه مسافات.' },
  'text-project': { title: 'معالجة بيانات شحنة', example: 'trackingCode.substr(3, 4)', description: 'فحصت رمزاً وعالجت تعليمات كاملة.' },
  'vector-create': { title: 'إنشاء قائمة متغيرة', example: 'vector<double> expenses;', description: 'عرّفت قائمة فارغة بنوع مناسب.' },
  'vector-push': { title: 'إضافة عنصر إلى النهاية', example: 'expenses.push_back(15.50);', description: 'أضفت عناصر بالترتيب المطلوب.' },
  'vector-size': { title: 'معرفة عدد العناصر', example: 'expenses.size()', description: 'سألت القائمة عن عددها الحالي.' },
  'vector-index': { title: 'قراءة عنصر بموقعه', example: 'orderNumbers[3]', description: 'حوّلت ترتيب العنصر إلى موقعه من الصفر.' },
  'vector-update': { title: 'تصحيح عنصر موجود', example: 'quantities[2] = 18;', description: 'غيّرت قيمة دون تغيير العدد.' },
  'vector-loop': { title: 'المرور على كل العناصر', example: 'for (int i = 0; i < orders.size(); i = i + 1) { /* ... */ }', description: 'كتبت حلقة تعمل مع أي عدد.' },
  'vector-pop': { title: 'حذف آخر عنصر بأمان', example: 'if (bookings.size() > 0) { bookings.pop_back(); }', description: 'حذفت بعد التأكد من وجود عنصر.' },
  'vectors-project': { title: 'إدارة قائمة كاملة', example: 'quantities.push_back(quantity);', description: 'أضفت وصححت وحذفت وأعددت تقريراً.' },
  'record-grouping': { title: 'اكتشاف مشكلة التنظيم', example: 'cost1, cost2', description: 'ميّزت خلط بيانات سجلين.' },
  'record-define': { title: 'تعريف شكل السجل', example: 'struct RepairTicket { int number; };', description: 'جمعت الحقول المترابطة في نوع واحد.' },
  'record-variable': { title: 'إنشاء سجل', example: 'RepairTicket firstTicket;', description: 'أنشأت متغيراً من نوعك.' },
  'record-field': { title: 'الوصول إلى حقل', example: 'firstTicket.customer = "Maha";', description: 'خزّنت وقرأت حقلاً بالنقطة.' },
  'record-independent': { title: 'سجلات مستقلة', example: 'secondTicket.estimatedCost = 135;', description: 'عدّلت سجلاً دون غيره.' },
  'record-input': { title: 'إدخال سجل', example: 'cin >> ticket.number;', description: 'قرأت قيم المستخدم في الحقول.' },
  'record-list': { title: 'قائمة سجلات', example: 'vector<RepairTicket> tickets;', description: 'خزّنت سجلات كاملة في قائمة.' },
  'record-element': { title: 'حقل داخل القائمة', example: 'tickets[1].customer', description: 'اخترت سجلاً ثم حقلاً منه.' },
  'record-report': { title: 'تقرير لكل السجلات', example: 'cout << tickets[i].number << endl;', description: 'عرضت كل سجل بحلقة واحدة.' },
  'records-project': { title: 'نظام سجلات كامل', example: 'loans.push_back(currentLoan);', description: 'بنيت برنامج سجلات وحدك.' },
  'print-text': { title: 'طباعة النصوص', example: 'cout << "مرحبا";', description: 'تطلب من الكمبيوتر أن يكتب رسالة على الشاشة.' },
  'new-line': { title: 'الانتقال لسطر جديد', example: 'cout << endl;', description: 'تجعل الكلام التالي يبدأ في سطر مستقل.' },
  'fix-semicolon': { title: 'إصلاح أول خطأ', example: 'cout << "تم!";', description: 'قرأت رسالة المترجم وأعدت الفاصلة المنقوطة.' },
  'spaces_are_output': { title: 'المسافات جزء من الناتج', example: 'cout << "  *" << endl;', description: 'رأيت أن الفراغات داخل النص تغيّر الشكل، وليست مجرد تنسيق للكود.' },
  'first-program': { title: 'أول برنامج مكتمل', example: 'int main() { /* إبداعك */ }', description: 'كتبت وشغّلت وعدّلت برنامجاً حقيقياً من البداية للنهاية.' },
};

const journeyConceptTitles: Record<string, string> = {
  for: 'حلقة for', 'for-counter': 'طباعة عدّاد الحلقة', 'for-table': 'جدول الضرب بحلقة',
  'loop-direction': 'العدّ التنازلي', 'loop-step': 'الخطوة والاتجاه', while: 'حلقة while',
  'while-input': 'الإدخال داخل while', 'while-division': 'عدّ الخانات', accumulator: 'المجموع المتراكم',
  'nested-loops': 'الحلقات المتداخلة', 'loops-project': 'لوحة الأرقام السحرية',
  'function-define': 'تعريف دالة', 'function-call': 'استدعاء الدوال', 'function-parameters': 'مدخلات الدالة',
  'function-return': 'إرجاع قيمة بـreturn', 'function-reuse': 'إعادة استعمال الوصفة', 'functions-project': 'بطاقة المستطيل',
  'array-index': 'فهرسة المصفوفة من صفر', 'array-assign': 'تعديل عربة', 'array-loop': 'المرور على المصفوفة',
  'array-reverse': 'قراءة المصفوفة بالعكس', 'array-average': 'المجموع والمتوسط', 'array-max': 'إيجاد أعلى قيمة',
  'array-min': 'إيجاد أقل قيمة', 'array-function': 'تمرير مصفوفة لدالة', 'arrays-project': 'بطاقة الدرجات',
  'string-length': 'طول الكلمة', 'string-index': 'فهرسة الحروف', 'string-loop': 'المرور على الحروف',
  'string-reverse': 'عكس الكلمة', 'string-count': 'عدّ حرف معين', 'string-combine': 'دمج الكلمات',
  'string-compare': 'مقارنة الكلمات', 'string-getline': 'قراءة الجملة كاملة', 'strings-project': 'ورشة الكلمات',
  'char-next': 'الحرف التالي', 'char-arithmetic': 'الحساب على الحروف', 'char-position': 'موضع الحرف',
  'char-shift': 'إزاحة الحروف', 'char-wrap': 'الدوران حول الأبجدية', 'char-decode': 'فك الشيفرة',
  'char-compare': 'مقارنة الحروف', 'chars-project': 'آلة الشيفرة السرية',
  'rand-modulo': 'تحويل العشوائية إلى مدى', 'rand-sequence': 'رميات متتابعة وصناديقها',
  'random-choice': 'قرار بقيمة عشوائية', 'random-range-n': 'رقم من 1 إلى n',
  'random-range-lo-hi': 'مدى من lo إلى hi', 'random-loop': 'تكرار الرميات',
  'random-shuffle': 'خلط القيم بصندوق مؤقت', 'random-guess-game': 'لعبة التخمين بالتلميحات',
  'random-array-count': 'عدّ الأوجه في مصفوفة', 'random-project': 'لعبة خمّن كاملة',
  'logic-and': 'الشرطان معاً بـ&&', 'logic-range-and': 'المدى والتسجيل معاً',
  'logic-or': 'اختيار أحد الشرطين بـ||', 'logic-or-equality': 'المقارنة بـ||',
  'logic-range': 'داخل المدى وخارجه', 'logic-estimate': 'المدى الشامل للحدود',
  'logic-parentheses': 'تجميع الشروط بالأقواس', 'logic-project': 'نظام تذاكر الملاهي',
  'switch-case': 'حالات switch', 'switch-default': 'الحالة الاحتياطية default',
  'switch-break': 'إيقاف الشلال بـbreak', 'switch-cases': 'أبواب case المتعددة',
  'switch-while': 'قائمة تتكرر بـwhile', 'switch-menu': 'قراءة الاختيار كل مرة',
  'switch-state': 'حالة القائمة والعداد', 'switch-return': 'إرجاع الاختيار من دالة',
  'switch-project': 'حاسبة الجيب', 'struct-dot': 'الوصول إلى حقول struct بالنقطة',
  'struct-fields': 'تعريف حقول بأنواع مختلفة', 'struct-compare': 'مقارنة حقول السجلات',
  'struct-array': 'خزانة سجلات struct', 'struct-average': 'المتوسط من حقول struct',
  'struct-function': 'تمرير struct إلى دالة', 'struct-return': 'إرجاع قيمة من حقول struct',
  'struct-best': 'البحث عن أفضل سجل', 'structs-project': 'دفتر اللاعبين',
  'file-write': 'الكتابة في ملف', 'file-write-values': 'حفظ قيم متعددة',
  'file-read-loop': 'القراءة حتى نهاية الملف', 'file-append': 'الإضافة دون محو القديم',
  'file-persistence': 'بقاء القيم بين التشغيلات', 'file-struct': 'حفظ سجل كامل',
  'files-project': 'دفتر النتائج الدائم',
  'pass-by-value': 'تمرير القيمة: الدالة تعمل على نسخة', 'pass-by-reference': 'تمرير المرجع: الدالة تعدّل الأصل',
  'reference-parameter': 'تعديل الأصل بمعامل مرجعي', 'reference-reset': 'تصفير الأصل عبر مرجع',
  'reference-state': 'حفظ الحالة بين النداءات', 'reference-swap': 'تبديل متغيرين بالمراجع',
  'reference-sort-two': 'ترتيب صندوقين بالمراجع', 'reference-sort-three': 'دالة تستعمل دالة ترتيب',
  'reference-input': 'القراءة داخل متغيرين أصليين', 'reference-struct-input': 'قراءة سجل عبر مرجع',
  'reference-room': 'تحديث حقول سجل Room', 'reference-output-parameters': 'إخراج نتيجتين بمعاملين مرجعيين',
  'reference-player': 'تحديث نقاط Player بالمرجع', 'reference-choice': 'الاختيار بين النسخة والمرجع',
  'references-project': 'مشروع صندوق البريد', 'reference-rotate': 'تدوير ثلاث قيم بالمراجع',
  'reference-min-max': 'الأصغر والأكبر عبر مرجعين',
  'shape-repeat': 'دالة ختم النص', 'shape-banner': 'دالة تجمع دوال',
  'shape-dashed': 'خط متقطع بدالة', 'shape-rectangle': 'رسم مستطيل بدالة',
  'shape-square': 'إعادة استخدام دالة المستطيل', 'shape-strip': 'شريط صفوف مختومة',
  'shape-triangle': 'مثلث متنامٍ', 'shape-full-triangle': 'بناء المثلث بالختم',
  'shape-inverted-triangle': 'مثلث مقلوب', 'shape-pyramid-guided': 'مسافات الهرم ونجومه',
  'shape-pyramid': 'دالة الهرم الكاملة', 'shape-tree': 'دالة تستدعي دالة الهرم',
  'shape-frame': 'إطار مجوف', 'shape-functions-project': 'مشروع مصنع الأشكال',
  'shape-diamond': 'ماسة من هرمتين',
  'pointer-declaration': 'تعريف مؤشر يحفظ عنواناً', 'pointer-two-declarations': 'مؤشران لصندوقين',
  'pointer-double': 'مؤشر إلى double', 'pointer-dereference-write': 'الكتابة عبر المؤشر',
  'pointer-read-write': 'القراءة والتحديث عبر المؤشر', 'pointer-swap': 'تبديل قيم بمؤشرين',
  'pointer-retarget': 'إعادة توجيه المؤشر', 'pointer-choice': 'توجيه المؤشر إلى الأكبر',
  'pointer-selected-write': 'تحديث القيمة المختارة', 'pointer-small-zero': 'تصفير الصندوق الأصغر',
  'pointer-array-element': 'مؤشر إلى عنصر مصفوفة', 'pointer-double-array': 'تحديث عنصر double',
  'nullptr-guard': 'فحص المؤشر الفارغ', 'pointers-project': 'مشروع دليل البيوت',
  'variables-declaration': 'تعريف المتغيرات', 'variables-assignment': 'إسناد قيمة جديدة',
  'variables-types': 'أنواع القيم', 'variables-debugging': 'تتبع قيم المتغيرات',
  'variables-player-card': 'بطاقة اللاعب بالمتغيرات', 'variables-output': 'طباعة المتغيرات',
  'variables-swap': 'تبديل الصناديق', 'variables-cin': 'قراءة قيمة في متغير', variables: 'مشروع المتغيرات',
  'pointer-array-access': 'الوصول إلى المصفوفة بمؤشر', 'pointer-array-bounds': 'حدود المصفوفة',
  'copy-constructor': 'نسخ الكائنات بالمُنشئ الناسخ', 'const-protection': 'حماية الكائنات باستخدام const', 'const-members': 'الكائنات الثابتة ودوالها', 'dynamic-arrays': 'حجز ذاكرة ديناميكية بـnew[]', 'delete-array': 'تحرير الذاكرة بـdelete[]',
  'cin-input': 'قراءة المستخدم بـcin', 'input-project': 'مشروع الإدخال التفاعلي',
  'math-operators': 'العمليات الحسابية', 'cafe-invoice': 'فاتورة المكتبة',
  'if-conditions': 'الشروط بـif وelse', 'smart-cashier': 'الكاشير الذكي',
  'logic-not': 'النفي بـ!', 'try-catch': 'شبكة try/catch', 'throw-message': 'إعلان الخطأ بـthrow',
  'safe-function': 'دالة آمنة', 'safe-loop': 'إعادة السؤال بشبكة', 'try-catch-project': 'مشروع حاسبة الأمان',
};

const journeyConceptExamples: Record<string, string> = {
  'rand-modulo': 'rand() % n + 1',
  'rand-sequence': 'int second = rand() % 6 + 1;',
  'random-choice': 'if (coin == 0) { /* ... */ }',
  'random-range-n': 'rand() % n + 1',
  'random-range-lo-hi': 'rand() % (hi - lo + 1) + lo',
  'random-loop': 'for (int i = 0; i < 5; i++) { /* ... */ }',
  'random-shuffle': 'temporary = numbers[i];',
  'random-guess-game': 'while (guess != secret) { /* ... */ }',
  'random-array-count': 'counts[d - 1] = counts[d - 1] + 1;',
  'random-project': 'srand(time(0));',
  'logic-and': 'age >= 10 && height >= 120',
  'logic-range-and': 'age >= 6 && age <= 12 && registered == 1',
  'logic-or': 'age < 5 || age >= 60',
  'logic-or-equality': 'day == 5 || day == 6',
  'logic-range': 'score >= 0 && score <= 100',
  'logic-estimate': 'hour >= 8 && hour <= 21',
  'logic-parentheses': 'age >= 60 || (coupon == 1 && age >= 18)',
  'logic-project': 'if (age < 4) { /* مجانية */ }',
  'switch-case': 'switch (choice) { case 1: /* ... */ }',
  'switch-default': 'default: cout << "اختيار غير موجود";',
  'switch-break': 'break;',
  'switch-cases': 'case 1: /* ... */ break; case 2: /* ... */ break;',
  'switch-while': 'while (choice != 3) { switch (choice) { /* ... */ } }',
  'switch-menu': 'cin >> choice;',
  'switch-state': 'count = count + 1;',
  'switch-return': 'return level;',
  'switch-project': 'switch (choice) { case 1: /* ... */ break; }',
  'struct-dot': 'p.name',
  'struct-fields': 'struct Pet { string name; int age; double weight; };',
  'struct-compare': 'if (first.age >= second.age) { /* ... */ }',
  'struct-array': 'team[i].name',
  'struct-average': 'total = total + team[i].score;',
  'struct-function': 'void printPet(Pet p) { /* ... */ }',
  'struct-return': 'return p.level * 10 + p.score;',
  'struct-best': 'if (team[i].level > team[best].level) { best = i; }',
  'structs-project': 'if (team[i].score > team[best].score) { best = i; }',
  'file-write': 'ofstream out("name.txt"); out << name; out.close();',
  'file-write-values': 'out << score << endl;',
  'file-read-loop': 'while (in >> score) { /* ... */ }',
  'file-append': 'ofstream out("visitors.txt", ios::app);',
  'file-persistence': 'in >> visits; visits = visits + 1;',
  'file-struct': 'out << p.name << " " << p.level << " " << p.score;',
  'files-project': 'ifstream in("scores.txt");',
  'pass-by-value': 'int addTax(int price, int tax) { return price + tax; }',
  'pass-by-reference': 'void sellStock(int& quantity, int sold) { quantity -= sold; }',
  'reference-parameter': 'void addTen(int& n) { n = n + 10; }',
  'reference-reset': 'void resetScore(int& score) { score = 0; }',
  'reference-state': 'n = n * 2 + 1;',
  'reference-swap': 'void swapNums(int& a, int& b) { /* temp */ }',
  'reference-sort-two': 'if (a > b) { swapNums(a, b); }',
  'reference-sort-three': 'sortTwo(a, b); sortTwo(b, c); sortTwo(a, b);',
  'reference-input': 'void readTwo(int& first, int& second) { cin >> first >> second; }',
  'reference-struct-input': 'void readPerson(Person& person) { cin >> person.name >> person.age; }',
  'reference-room': 'cin >> room.width >> room.height;',
  'reference-output-parameters': 'void stats(int a, int b, int& sum, int& diff) { /* ... */ }',
  'reference-player': 'player.score = player.score + points;',
  'reference-choice': 'void showScore(int score); void addBonus(int& score);',
  'references-project': 'addOne(x); show(x, y);',
  'reference-rotate': 'temp = a; a = b; b = c; c = temp;',
  'reference-min-max': 'void minMax(int a, int b, int& smaller, int& bigger) { /* ... */ }',
  'shape-repeat': 'string repeat(string s, int times) { /* ... */ return result; }',
  'shape-banner': 'void printBanner(string word, int width) { /* repeat */ }',
  'shape-dashed': 'cout << repeat("-", n);',
  'shape-rectangle': 'void printRectangle(int w, int h) { /* nested loops */ }',
  'shape-square': 'void printSquare(int n) { printRectangle(n, n); }',
  'shape-strip': 'void printStrip(string s, int rows) { /* ... */ }',
  'shape-triangle': 'void printTriangle(int n) { /* nested loops */ }',
  'shape-full-triangle': 'cout << repeat("*", i) << endl;',
  'shape-inverted-triangle': 'for (int i = n; i >= 1; i--) { /* ... */ }',
  'shape-pyramid-guided': 'repeat(" ", n - i); repeat("*", 2 * i - 1);',
  'shape-pyramid': 'void printPyramid(int n) { /* ... */ }',
  'shape-tree': 'void printTree(int n) { printPyramid(n); }',
  'shape-frame': 'if (row == 1 || row == h) { /* border */ } else { /* inside */ }',
  'shape-functions-project': 'switch (choice) { case 1: printRectangle(w, h); break; }',
  'shape-diamond': 'void printDiamond(int n) { /* two pyramids */ }',
  'pointer-declaration': 'int* p = &score;',
  'pointer-two-declarations': 'int* px = &x; int* py = &y;',
  'pointer-double': 'double* p = &score;',
  'pointer-dereference-write': '*p = 42;',
  'pointer-read-write': '*p = *p * 2;',
  'pointer-swap': 'void swapValues(int* pa, int* pb) { /* ... */ }',
  'pointer-retarget': 'p = &y;',
  'pointer-choice': 'if (b > a) { p = &b; }',
  'pointer-selected-write': '*p = *p + 100;',
  'pointer-small-zero': 'if (a < b) { *p = 0; }',
  'pointer-array-element': 'int* p = &arr[i];',
  'pointer-double-array': 'double* p = &arr[i]; *p = *p * 2;',
  'nullptr-guard': 'if (p != nullptr) { cout << *p; }',
  'pointers-project': 'p = &a; if (p != nullptr) { *p = value; }',
  'variables-declaration': 'int level = 7;', 'variables-assignment': 'score = 10;',
  'variables-types': 'double points = 18.5;', 'variables-debugging': 'score = score + 1;',
  'variables-player-card': 'cout << player << level << points;', 'variables-output': 'cout << points << endl;',
  'variables-swap': 'int temp = a; a = b; b = temp;', 'variables-cin': 'cin >> score;', variables: 'string player = "Sara";',
  'pointer-array-access': 'int* p = prices;', 'pointer-array-bounds': 'for (int i = 0; i < 3; i++)',
  'copy-constructor': 'Device d2 = d1;', 'const-protection': 'void display() const;', 'const-members': 'int getId() const;', 'dynamic-arrays': 'int* p = new int[count];', 'delete-array': 'delete[] p;',
  'cin-input': 'cin >> name;', 'input-project': 'cin >> name >> age;',
  'math-operators': 'total = coffee + cake + juice;', 'cafe-invoice': 'cout << total << endl;',
  'if-conditions': 'if (age >= 10) { /* ... */ } else { /* ... */ }',
  'smart-cashier': 'if (battery < 20) { cout << "اشحن هاتفك"; }',
  'logic-not': 'if (!(age < 18)) { /* ... */ }',
  'try-catch': 'try { /* ... */ } catch (const char* msg) { /* ... */ }',
  'throw-message': 'if (b == 0) { throw "لا يمكن القسمة على صفر"; }',
  'safe-function': 'int safeDivide(int a, int b) { if (b == 0) throw "..."; return a / b; }',
  'safe-loop': 'while (done == 0) { try { /* ... */ } catch (const char* msg) { /* ... */ } }',
  'try-catch-project': 'try { cout << divide(a, b); } catch (const char* msg) { /* ... */ }',
  accumulator: 'total = total + scores[i];',
  'nested-loops': 'for (int i = 1; i <= n; i++) { for (int j = 1; j <= i; j++) { /* ... */ } }',
};

const pythonConceptTitles: Record<string, string> = {
  'python-first-word-complete': 'أول برنامج Python مكتمل',
  'python-variables-complete': 'إتقان المتغيرات في Python',
  'python-input-complete': 'برامج Python التفاعلية',
  'python-math-complete': 'مشروع كاشير المقهى',
  'python-rocket-project': 'رسم الصاروخ بالأوامر',
  'python-captain-card': 'بطاقة القبطان بالمتغيرات',
  'python-club-card': 'بطاقة النادي التفاعلية',
  'python-cafe-shift': 'حساب وردية زبونين',
  'python-int-input': 'تحويل الإجابة إلى عدد',
  'python-assign-input': 'حفظ إجابة المستخدم',
};

export function detailForConcept(id: string): { title: string; example: string; description: string } {
  const known = conceptDetails[id];
  if (known) return known;
  if (id.startsWith('python-')) {
    const example = id.includes('input') || id.includes('club') ? 'name = input("ما اسمك؟ ")'
      : id.includes('variable') || id.includes('captain') || id.includes('assignment') ? 'rocket_name = "نور"'
        : id.includes('math') || id.includes('cafe') || id.includes('discount') || id.includes('division') ? 'total = price * count - discount'
          : 'print("مرحبا")';
    return {
      title: pythonConceptTitles[id] ?? 'مهارة Python تطبيقية',
      example,
      description: 'أثبتّ هذه المهارة بتنفيذ Python حقيقي وبمدخلات متنوعة.',
    };
  }
  const example = journeyConceptExamples[id] ?? (
    id.startsWith('for') || id.startsWith('loop') ? 'for (int i = 1; i <= n; i++) { /* ... */ }'
      : id.startsWith('while') ? 'while (condition) { /* غيّر الشرط */ }'
        : id.startsWith('function') ? 'int area(int w, int h) { return w * h; }'
          : id.startsWith('array') ? 'scores[i]'
            : id.startsWith('string') ? 'word[i]'
              : id.startsWith('char') ? "pos = (pos + shift) % 26;"
                : 'total = total + value;'
  );
  return {
    title: journeyConceptTitles[id] ?? 'مهارة C++ تطبيقية',
    example,
    description: 'أثبتّ هذه المهارة بكود حقيقي يعمل على قيم مختلفة.',
  };
}

const journeyMilestones: Record<string, { title: string; body: string }> = {
  'static-members': { title: 'حافظ العدّاد', body: 'أنشأت عضواً ودالة ثابتة تشترك فيهما جميع كائنات الفئة' },
  'enum-states': { title: 'منظم الحالات', body: 'مثلت حالات الطلب بأسماء واضحة باستخدام enum وenum class' },
  'init-lists': { title: 'متقن التهيئة', body: 'هيأت أعضاء الفئة بقائمة التهيئة بالترتيب الصحيح' },
  constructors: { title: 'صانع البدايات', body: 'جعلت كل كائن يولد وبياناته جاهزة' },
  'object-lists': { title: 'مدير السجل', body: 'أدرت سجل موظفين من كائنات: عرضت وبحثت وعدّلت' },
  classes: { title: 'مصمم الأنواع', body: 'صممت فئة تحمي بياناتها وأنشأت منها كائنات' },
  saving: { title: 'أمين السجلات', body: 'حفظت بيانات حقيقية واسترجعتها في تشغيل آخر' },
  text: { title: 'خبير النصوص', body: 'جهّزت بيانات شحنة من رمزها وتعليماتها' },
  vectors: { title: 'أمين المستودع', body: 'أدرت قائمة شحنات تنمو وتتقلص' },
  records: { title: 'منظّم السجلات', body: 'بنيت سجلاً لكل عملية وجمعتها في قائمة' },
  loops: { title: 'مشغّل الدوّارات', body: 'بنيت برنامج فحص مخزون بحلقة' },
  functions: { title: 'مخترع الأوامر', body: 'بنيت فاتورة طباعة من دوال متعاونة' },
  arrays: { title: 'قائد القطار', body: 'بنيت تقرير مخزون بمصفوفة واحدة' },
  strings: { title: 'محلل الكلمات', body: 'بنيت ورشة تفحص أي كلمة لاتينية' },
  chars: { title: 'صانع الشيفرة', body: 'صنعت آلة تشفّر الرسائل وتفكّها' },
  random: { title: 'سيّد النرد', body: 'صنعت لعبة تخمين برقم سري وتلميحات' },
  logic: { title: 'حارس البوابتين', body: 'صنعت نظام تذاكر بشروط مركبة' },
  switch: { title: 'مصمم القوائم', body: 'صنعت حاسبة جيب تتكرر حتى الخروج' },
  structs: { title: 'أمين الدفتر', body: 'صنعت دفتر لاعبين يختار الأفضل بالنقاط' },
  files: { title: 'حافظ الذاكرة', body: 'صنعت دفتراً يبقى بعد إغلاق البرنامج' },
  'try-catch': { title: 'مهدّئ الأخطاء', body: 'صنعت برنامجاً يحاول ويحتاط دون أن ينهار' },
  'shape-functions': { title: 'مهندس فريق الدوال', body: 'بنيت مصنع أشكال من دوال تتعاون' },
  references: { title: 'ساعي البريد الماهر', body: 'حدّثت الصناديق الأصلية عبر المراجع' },
  pointers: { title: 'حارس العناوين', body: 'قرأت العناوين وحدّثت قيمها عبر المؤشرات' },
};

const interests = [
  ['football', 'كرة القدم'], ['games', 'الألعاب'], ['space', 'الفضاء'], ['cars', 'السيارات'],
  ['animals', 'الحيوانات'], ['cooking', 'الطبخ'], ['music', 'الموسيقى'], ['none', 'محايد'],
] as const;

interface ProfileScreenProps {
  initialTab?: 'profile' | 'achievements';
  onBack: () => void;
  onMap: () => void;
  onProfile: () => void;
  onAchievements: () => void;
}

interface Achievement {
  id: string;
  title: string;
  body: string;
  earned: boolean;
  icon: typeof Code2;
}

export default function ProfileScreen({ initialTab = 'profile', onBack, onMap, onProfile, onAchievements }: ProfileScreenProps) {
  const concepts = useProgressStore((state) => state.concepts);
  const completions = useProgressStore((state) => state.completions);
  const learningEvents = useProgressStore((state) => state.learningEvents);
  const studentCard = useProgressStore((state) => state.studentCard);
  const setInterests = useProgressStore((state) => state.setInterests);
  const streak = useProgressStore((state) => state.streak);
  const theme = useProgressStore((state) => state.theme);
  const sound = useProgressStore((state) => state.sound);
  const setTheme = useProgressStore((state) => state.setTheme);
  const setSound = useProgressStore((state) => state.setSound);
  const stars = useTotalStars();
  const starters: Achievement[] = [
    { id: 'program', title: 'أول «مرحبا»', body: 'شغّلت أول برنامج حقيقي', earned: concepts.includes('print-text') || concepts.includes('python-first-run') || Boolean(completions['first-word']) || Boolean(completions['python-first-word']), icon: Code2 },
    { id: 'fix', title: 'المُصلح الصغير', body: 'قرأت خطأ وأصلحته بنفسك', earned: concepts.includes('fix-semicolon'), icon: Award },
    { id: 'create', title: 'صانع المثلث', body: 'رسمت مثلث النجوم بمسافاته الصحيحة', earned: Boolean(completions['first-word']), icon: Medal },
    { id: 'hunter', title: 'المحقق الصغير', body: 'قبضت على خطأ في كود يبدو سليماً', earned: learningEvents.some((event) => event.type === 'bug_fixed'), icon: Search },
  ];
  const milestoneNumbers = new Map(getWorldPack('cpp').curriculum.map((item) => [item.id, item.number]));
  const groups = [
    { name: 'بداياتك', tone: 0, items: starters },
    ...journeyRegions.cpp.map((region, tone) => ({
      name: region.name,
      tone,
      items: Object.entries(journeyMilestones)
        .filter(([id]) => { const number = milestoneNumbers.get(id) ?? 0; return number >= region.from && number <= region.to; })
        .map(([id, milestone]) => ({ id, ...milestone, earned: Boolean(completions[id]), icon: Trophy })),
    })),
  ].filter((group) => group.items.length);
  const all = groups.flatMap((group) => group.items);
  const earnedCount = all.filter((item) => item.earned).length;
  const level = Math.min(3, Object.keys(completions).length + 1);
  const showAchievements = initialTab === 'achievements';

  const toggleInterest = (id: string) => {
    if (id === 'none') { setInterests(['none']); return; }
    const active = studentCard.interests.filter((item) => item !== 'none');
    setInterests(active.includes(id) ? active.filter((item) => item !== id) : [...active, id].slice(-2));
  };

  return (
    <div className="profile-screen sky" data-world="cpp">
      <div className="sky__stars" aria-hidden="true" />
      <header className="simple-page-header page-shell"><div><button className="round-icon-button" onClick={onBack} aria-label={ar.back}><ArrowRight size={19} /></button><Logo /></div><h1>{showAchievements ? ar.achievements : ar.learningRecord}</h1><span /></header>
      <main className="profile-main page-shell">
        <section className="profile-hero-card">
          <div className="large-profile-avatar"><UserRound size={34} /></div>
          <div className="profile-identity"><h2>صديقنا المبرمج</h2><p>المستوى {level}، مستكشف C++. كل محاولة هنا تقدّم حقيقي.</p></div>
          <dl className="profile-stats">
            <div><dt>{ar.stars}</dt><dd><Star size={20} fill="currentColor" />{stars}</dd></div>
            <div><dt>{ar.dayStreak}</dt><dd><Flame size={20} fill="currentColor" />{streak}</dd></div>
            <div><dt>{ar.conceptsLearned}</dt><dd><BookOpenCheck size={20} />{concepts.length}</dd></div>
          </dl>
        </section>

        <nav className="profile-tabs" aria-label="أقسام الملف">
          <button aria-current={showAchievements ? undefined : 'page'} onClick={onProfile}><BookOpenCheck size={17} />ما تعلمته</button>
          <button aria-current={showAchievements ? 'page' : undefined} onClick={onAchievements}><Medal size={17} />{ar.achievements}<span>{earnedCount} من {all.length}</span></button>
        </nav>

        {showAchievements ? (
          <div className="achievement-groups">
            {groups.map((group) => (
              <section key={group.name} data-tone={group.tone}>
                <h2>{group.name}</h2>
                <div className="achievement-list">
                  {group.items.map(({ id, title, body, earned, icon: Icon }) => <article className={`achievement-card ${earned ? 'is-earned' : ''}`} key={id}><span><Icon size={28} /></span><h3>{title}</h3><p>{body}</p><small>{earned ? <><Check size={14} />حصلت عليه</> : 'لم يُفتح بعد'}</small></article>)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="profile-columns">
            <section className="learning-section" aria-label={ar.learningRecord}>
              {concepts.length ? <div className="concept-list">{concepts.map((id) => { const detail = detailForConcept(id); return <article className="concept-card" key={id}><span className="concept-check"><Check size={16} /></span><div><h3>{detail.title}</h3><p>{detail.description}</p><code dir="ltr">{detail.example}</code></div></article>; })}</div> : <div className="profile-empty"><BookOpenCheck size={34} /><h3>أول مهارة تنتظرك</h3><p>ابدأ الدرس الأول، وستظهر هنا كل مهارة تتقنها مع مثال قصير.</p><button className="primary-button" onClick={onMap}>الذهاب إلى الرحلة</button></div>}
            </section>
            <aside>
              <div className="profile-settings"><h3>تفضيلاتك</h3><button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}><span>{theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}{theme === 'light' ? ar.darkMode : ar.lightMode}</span><i className={theme === 'dark' ? 'on' : ''}><b /></i></button><button onClick={() => setSound(!sound)}><span>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}{ar.sound}</span><i className={sound ? 'on' : ''}><b /></i></button><div className="profile-interests"><h4>أمثلة تقترب منك</h4><p>تظهر في بعض المهام فقط، والشرح يبقى محايداً.</p><div>{interests.map(([id, label]) => <button key={id} className={studentCard.interests.includes(id) ? 'is-selected' : ''} onClick={() => toggleInterest(id)} aria-pressed={studentCard.interests.includes(id)}>{label}</button>)}</div></div></div>
            </aside>
          </div>
        )}
      </main>
      <MobileNav active={initialTab} onMap={onMap} onProfile={onProfile} onAchievements={onAchievements} />
    </div>
  );
}
