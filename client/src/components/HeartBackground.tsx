import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Ambient background: soft romance gradients, blurred blush orbs and slowly
 * drifting petals/hearts. Purely decorative and hidden from assistive tech.
 */
export function HeartBackground() {
  const prefersReduced = useReducedMotion();

  const petals = useMemo(
    () =>
      Array.from({ length: 16 }, (_, index) => ({
        id: index,
        left: `${(index * 6.7 + 4) % 100}%`,
        delay: -(index * 1.9),
        duration: 26 + ((index * 7) % 18),
        size: 12 + ((index * 5) % 16),
        drift: index % 2 === 0 ? '60px' : '-50px',
        opacity: 0.18 + ((index % 4) * 0.07),
        glyph: index % 3 === 0 ? '♥' : index % 3 === 1 ? '❀' : '✦',
      })),
    []
  );

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-paper" />
      <div className="absolute inset-0 bg-romance-radial opacity-90" />

      <motion.div
        className="absolute -left-24 top-[-6rem] h-[26rem] w-[26rem] rounded-full bg-blush-300/50 blur-[90px]"
        animate={prefersReduced ? undefined : { x: [0, 30, 0], y: [0, 24, 0], scale: [1, 1.07, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-32 top-24 h-[30rem] w-[30rem] rounded-full bg-cream-300/70 blur-[110px]"
        animate={prefersReduced ? undefined : { x: [0, -26, 0], y: [0, 34, 0], scale: [1, 1.05, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-[-10rem] left-1/3 h-[24rem] w-[24rem] rounded-full bg-blush-200/70 blur-[100px]"
        animate={prefersReduced ? undefined : { x: [0, 24, 0], y: [0, -20, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
      />

      {!prefersReduced &&
        petals.map((petal) => (
          <span
            key={petal.id}
            className="absolute bottom-[-10vh] animate-driftUp text-blush-500"
            style={{
              left: petal.left,
              fontSize: `${petal.size}px`,
              animationDuration: `${petal.duration}s`,
              animationDelay: `${petal.delay}s`,
              ['--drift' as string]: petal.drift,
              opacity: petal.opacity,
            }}
          >
            {petal.glyph}
          </span>
        ))}

      <div className="absolute inset-0 veil" />
    </div>
  );
}

export default HeartBackground;
