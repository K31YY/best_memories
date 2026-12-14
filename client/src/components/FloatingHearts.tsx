import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';

interface FloatingHeartsProps {
  count?: number;
  className?: string;
  /** Compact mode keeps hearts close to their container (hero photo). */
  compact?: boolean;
}

/**
 * Floating hearts for hero sections. Positions are deterministic so hearts do
 * not jump around between renders, and animation is skipped for reduced motion.
 */
export function FloatingHearts({ count = 12, className = '', compact = false }: FloatingHeartsProps) {
  const prefersReduced = useReducedMotion();

  const hearts = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => {
        const seed = (index * 37) % 100;
        return {
          id: index,
          left: `${compact ? (seed % 96) : (seed * 0.92 + 2)}%`,
          top: `${compact ? (index * 13 + 6) % 92 : (index * 11 + 8) % 88}%`,
          size: 10 + ((index * 7) % 22),
          delay: index * 0.45,
          duration: 6 + ((index * 3) % 7),
          opacity: 0.22 + ((index % 5) * 0.12),
        };
      }),
    [count, compact]
  );

  if (prefersReduced) return null;

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {hearts.map((heart) => (
        <motion.span
          key={heart.id}
          className="absolute text-blush-500"
          style={{ left: heart.left, top: heart.top, opacity: heart.opacity }}
          animate={{ y: [0, -26, 0], x: [0, 10, 0], rotate: [0, 8, -6, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: heart.duration, delay: heart.delay, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Heart size={heart.size} strokeWidth={1.4} fill="currentColor" className="text-blush-400" />
        </motion.span>
      ))}
    </div>
  );
}

export default FloatingHearts;
