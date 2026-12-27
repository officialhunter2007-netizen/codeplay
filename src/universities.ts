import sanaaLogo from './assets/universities/sanaa-fcit.png';

export interface Department {
  id: string;
  name: string;
  description: string;
}

export interface University {
  id: string;
  name: string;
  faculty: string;
  logo: string;
  /** تُضاف الأقسام هنا (الأمن السيبراني، تقنية المعلومات، …) فتظهر في الصفحة تلقائياً. */
  departments: Department[];
}

/** لإضافة جامعة جديدة أضف عنصراً هنا وضع شعارها في assets/universities. */
export const universities: University[] = [
  {
    id: 'sanaa',
    name: 'جامعة صنعاء',
    faculty: 'كلية الحاسوب وتكنولوجيا المعلومات',
    logo: sanaaLogo,
    departments: [],
  },
];
