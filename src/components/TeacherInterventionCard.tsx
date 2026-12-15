import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, RotateCcw } from 'lucide-react';
import teacherImage from '../assets/need-help.png';

interface TeacherInterventionOverlayProps {
  onAccept: () => void;
  onDecline: () => void;
}

export function TeacherInterventionOverlay({ onAccept, onDecline }: TeacherInterventionOverlayProps) {
  const reducedMotion = useReducedMotion();
  const acceptRef = useRef<HTMLButtonElement>(null);
  const declineRef = useRef(onDecline);
  declineRef.current = onDecline;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => acceptRef.current?.focus({ preventScroll: true }));
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') declineRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <motion.div
      className="teacher-game-intervention"
      data-teacher-intervention="consent"
      dir="rtl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="teacher-game-character"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -70, y: 70, rotateY: -24, scale: 0.88 }}
        animate={{ opacity: 1, x: 0, y: 0, rotateY: 0, scale: 1 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -45, y: 55, scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 180, damping: 20, mass: 0.9 }}
        style={{ transformPerspective: 1000 }}
      >
        <motion.img
          src={teacherImage}
          alt="عمرو يمد يده لمساعدتك"
          draggable={false}
          animate={reducedMotion ? undefined : { y: [0, -7, 0] }}
          transition={{ delay: 0.65, duration: 3.1, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>

      <motion.section
        className="teacher-game-speech"
        role="dialog"
        aria-modal={false}
        aria-labelledby="teacher-game-speech-title"
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 20, y: 18, scale: 0.78, rotateY: -8 }}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotateY: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 12, y: 12, scale: 0.9 }}
        transition={{ delay: reducedMotion ? 0 : 0.2, type: 'spring', stiffness: 300, damping: 23 }}
        style={{ transformPerspective: 900 }}
      >
        <h2 id="teacher-game-speech-title">يبدو أنك تحتاج إلى مساعدة، هل تسمح لي أن أتدخل؟</h2>
        <div className="teacher-game-speech-actions">
          <motion.button ref={acceptRef} type="button" className="teacher-game-accept" onClick={onAccept} whileTap={reducedMotion ? undefined : { scale: 0.95 }}>
            <Check size={19} /> نعم، ابدأ
          </motion.button>
          <motion.button type="button" className="teacher-game-decline" onClick={onDecline} whileTap={reducedMotion ? undefined : { scale: 0.97 }}>
            <RotateCcw size={16} /> سأحاول بنفسي
          </motion.button>
        </div>
      </motion.section>
    </motion.div>,
    document.body,
  );
}
