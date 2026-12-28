import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, CircleHelp } from 'lucide-react';
import type { QuickCheckOption, QuickCheckQuestion } from './LearningCards';
import { HighlightedCode, TeacherInlineText } from './TeacherText';
import { ar } from '../i18n/ar';
import teacherImage from '../assets/question-teacher.png';
import './quick-check-overlay.css';

const optionMarkers = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

/** اختيار هو سطر كود كامل: يُعرض قطعة واحدة من اليسار، لا رقاقات متفرقة يعيد الاتجاه ترتيبها. */
export const isCodeOption = (label: string) => !/[\u0600-\u06FF`]/.test(label) && /;|<<|>>/.test(label) && label.length > 2;

export function QuickCheckOverlay({ question, busy, onAnswer }: {
  question: QuickCheckQuestion;
  busy: boolean;
  onAnswer: (option: QuickCheckOption) => void;
}) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => {
      cardRef.current?.querySelector<HTMLButtonElement>('.quick-check-overlay__option')?.focus({ preventScroll: true });
    });
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !cardRef.current) return;
      const focusable = Array.from(cardRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]'));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !cardRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', keepFocusInside);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', keepFocusInside);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <motion.div
      className="quick-check-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      dir="rtl"
    >
      <div className={`quick-check-overlay__layout${question.code ? ' has-code' : ''}`}>
        <motion.figure
          className="quick-check-overlay__character"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 55, y: 35, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 35, y: 25, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 170, damping: 21 }}
          aria-hidden="true"
        >
          <motion.img
            src={teacherImage}
            alt=""
            draggable={false}
            animate={reducedMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ delay: 0.7, duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </motion.figure>

        <motion.section
          ref={cardRef}
          className="quick-check-overlay__card"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`quick-check-title-${question.id}`}
          aria-describedby={`quick-check-help-${question.id}`}
          aria-busy={busy}
          data-learning-card="quick-check"
          data-question-id={question.id}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 32, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
          transition={{ delay: reducedMotion ? 0 : 0.12, type: 'spring', stiffness: 230, damping: 24 }}
        >
          <header className="quick-check-overlay__header">
            <span className="quick-check-overlay__badge"><CircleHelp size={22} aria-hidden="true" /></span>
            <strong>أريد أن أتحقق من فهمك</strong>
          </header>

          <h2 id={`quick-check-title-${question.id}`} className="quick-check-overlay__prompt" dir="auto">
            <TeacherInlineText text={question.prompt} />
          </h2>

          <div className="quick-check-overlay__body">
          {(question.code || question.output) && (
          <div className="quick-check-overlay__context">
          {question.code && (
            <pre className="quick-check-overlay__code" dir="ltr" tabIndex={0} aria-label={ar.codeSnippet}>
              <code><HighlightedCode text={question.code} /></code>
            </pre>
          )}

          {question.output && (
            <figure className="quick-check-overlay__screen">
              <figcaption>ما ظهر على الشاشة</figcaption>
              <pre dir="ltr">{question.output}</pre>
            </figure>
          )}
          </div>
          )}

          <div className="quick-check-overlay__options" role="group" aria-label={ar.answerOptions}>
            {question.options.map((option, index) => (
              <motion.button
                key={option.id}
                type="button"
                className="quick-check-overlay__option"
                disabled={busy}
                onClick={() => onAnswer(option)}
                whileHover={reducedMotion ? undefined : { y: -2 }}
                whileTap={reducedMotion ? undefined : { scale: 0.985 }}
              >
                <span className="quick-check-overlay__marker" aria-hidden="true">{optionMarkers[index] ?? index + 1}</span>
                {/* الجملة العربية تُقرأ من اليمين ولو بدأت بكلمة إنجليزية، والكود وحده من اليسار. */}
                <span className="quick-check-overlay__answer" dir={/[\u0600-\u06FF]/.test(option.label) ? 'rtl' : 'ltr'}>
                  {isCodeOption(option.label)
                    ? <code className="quick-check-overlay__option-code" dir="ltr"><HighlightedCode text={option.label} /></code>
                    : <TeacherInlineText text={option.label} />}
                  {option.output !== undefined && (
                    <pre className="quick-check-overlay__output" dir="auto">{option.output}</pre>
                  )}
                </span>
                <ChevronLeft className="quick-check-overlay__arrow" size={18} aria-hidden="true" />
              </motion.button>
            ))}
          </div>
          </div>

          <p id={`quick-check-help-${question.id}`} className="quick-check-overlay__help">اختر إجابة واحدة للمتابعة</p>
        </motion.section>
      </div>
    </motion.div>,
    document.body,
  );
}
