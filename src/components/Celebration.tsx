import { motion } from 'framer-motion';
import { Star } from 'lucide-react';

const colors = ['var(--chart-1)', 'var(--chart-5)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-2)'];

export default function Celebration({ celebrationKey, level }: { celebrationKey: number; level: 'small' | 'medium' | 'high' }) {
  if (!celebrationKey) return null;
  const count = level === 'high' ? 30 : 14;
  return (
    <div className="celebration-layer" aria-hidden="true" key={celebrationKey}>
      {Array.from({ length: count }, (_, index) => {
        const left = (index * 37 + 11) % 100;
        const drift = ((index * 29) % 140) - 70;
        return (
          <motion.span
            className="confetti-piece"
            key={index}
            style={{ left: `${left}%`, backgroundColor: colors[index % colors.length] }}
            initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
            animate={{ y: window.innerHeight + 80, x: drift, rotate: 480 + index * 20, opacity: [1, 1, 0] }}
            transition={{ duration: 2.8 + (index % 5) * 0.25, delay: (index % 8) * 0.06, ease: 'easeIn' }}
          />
        );
      })}
      {level === 'high' && (
        <motion.div className="celebration-stars" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 13 }}>
          {[0, 1, 2].map((star) => <Star key={star} fill="currentColor" />)}
        </motion.div>
      )}
    </div>
  );
}
