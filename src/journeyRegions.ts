/** أقاليم الرحلة: تقسّم المحطات الطويلة إلى أربع مراحل يفهمها الطالب. */
export interface JourneyRegion {
  from: number;
  to: number;
  name: string;
  goal: string;
}

export const journeyRegions: Record<'cpp' | 'python', JourneyRegion[]> = {
  cpp: [
    { from: 1, to: 3, name: 'أول الكلام', goal: 'تخاطب الحاسوب، وتحفظ فيه، وتسمع منه' },
    { from: 9, to: 10, name: 'قوائم وسجلات', goal: 'تدير قوائم تتغير، وتنظم كل سجل ببياناته' },
    { from: 11, to: 11, name: 'لغة النصوص', goal: 'تفحص الرموز والعناوين والرسائل وتعالجها' },
    { from: 12, to: 12, name: 'ذاكرة لا تضيع', goal: 'تحفظ بيانات برنامجك وتستعيدها في تشغيل لاحق' },
    { from: 17, to: 18, name: 'أنواع من تصميمك', goal: 'تصمم فئة تحمي بياناتها، وتدير مجموعة من كائناتها' },
  ],
  python: [],
};
