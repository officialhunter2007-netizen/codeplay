import type { ReactNode } from 'react';

export function CoachAsk({ children }: { children: ReactNode }) {
  return <section className="coach-ask teacher-question-section" aria-label="اسأل عمرو">{children}</section>;
}
