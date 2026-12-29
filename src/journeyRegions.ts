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
    { from: 9, to: 9, name: 'بيانات تتغير', goal: 'تدير قائمة يزيد عددها وينقص أثناء العمل' },
    { from: 11, to: 11, name: 'لغة النصوص', goal: 'تفحص الرموز والعناوين والرسائل وتعالجها' },
  ],
  python: [],
};
