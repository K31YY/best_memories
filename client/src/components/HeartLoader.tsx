import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';

interface HeartLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullscreen?: boolean;
}

const SIZES = { sm: 16, md: 26, lg: 40 } as const;

/** Heart-shaped loading animation used across the app. */
export function HeartLoader({ label, size = 'md', fullscreen = false }: HeartLoaderProps) {
  const prefersReduced = useReducedMotion();
  const px = SIZES[size];

  const hearts = [0, 1, 2];

  return (
    <div
      className={`flex flex-col items-center justify-center gap-4 ${fullscreen ? 'min-h-[60vh] w-full' : 'py-6'}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-end gap-1.5">
        {hearts.map((index) => (
          <motion.span
            key={index}
            className="text-blush-500"
            animate={prefersReduced ? undefined : { y: [0, -10, 0], scale: [1, 1.14, 1], opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut', delay: index * 0.14 }}
          >
            <Heart size={px - index * 4} fill="currentColor" strokeWidth={0} />
          </motion.span>
        ))}
      </div>
      <p className="text-xs font-medium uppercase tracking-[0.3em] text-ink-300">{label || 'Loading our story'}</p>
    </div>
  );
}

/** Full-page variant for route-level suspense states. */
export function PageLoader({ label }: { label?: string }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <HeartLoader fullscreen label={label} />
    </div>
  );
}

export default HeartLoader;
