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
  ],
  python: [{ from: 1, to: 4, name: 'أول الكلام', goal: 'تكتب أوامرك الأولى وتبني بها أشياء صغيرة' }],
};
