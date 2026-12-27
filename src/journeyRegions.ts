/** أقاليم الرحلة: تقسّم المحطات الطويلة إلى أربع مراحل يفهمها الطالب. */
export interface JourneyRegion {
  from: number;
  to: number;
  name: string;
  goal: string;
}

export const journeyRegions: Record<'cpp' | 'python', JourneyRegion[]> = {
  cpp: [
    { from: 1, to: 4, name: 'أول الكلام', goal: 'تخاطب الحاسوب، وتسمع منه، وتحسب معه' },
    { from: 5, to: 7, name: 'القرار والتكرار', goal: 'برنامجك يختار، ويعيد، ويتعلّم أوامر جديدة' },
    { from: 8, to: 13, name: 'البيانات والألعاب', goal: 'قوائم وكلمات وشيفرة ونرد' },
    { from: 14, to: 19, name: 'البرامج الحقيقية', goal: 'ملفات، وأخطاء تُعالج، ومشاريع تعيش' },
  ],
  python: [{ from: 1, to: 4, name: 'أول الكلام', goal: 'تكتب أوامرك الأولى وتبني بها أشياء صغيرة' }],
};
