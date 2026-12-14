import { motion, useReducedMotion } from 'framer-motion';
import { useCountdown, useElapsed } from '../hooks/useTime';

interface DurationCounterProps {
  start?: string | null;
  className?: string;
}

const LABELS = ['Years', 'Months', 'Days', 'Hours', 'Minutes', 'Seconds'] as const;

/** Animated relationship duration: years · months · days · hours · minutes · seconds. */
export function DurationCounter({ start, className = '' }: DurationCounterProps) {
  const elapsed = useElapsed(start);
  const values = [elapsed.years, elapsed.months, elapsed.days, elapsed.hours, elapsed.minutes, elapsed.seconds];

  return (
    <div className={`surface relative overflow-hidden px-4 py-5 sm:px-7 ${className}`}>
      <div className="pointer-events-none absolute -left-10 top-0 h-24 w-24 rounded-full bg-blush-200/60 blur-2xl" />
      <div className="pointer-events-none absolute -right-8 bottom-0 h-24 w-24 rounded-full bg-cream-300/70 blur-2xl" />

      <div className="relative flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-blush-600">Together for</p>
        <p className="font-hand text-lg text-ink-300">and counting</p>
      </div>

      <div className="relative mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
        {values.map((value, index) => (
          <div
            key={LABELS[index]}
            className="group relative rounded-2xl border border-edge bg-panel px-2 py-3 text-center edge-highlight backdrop-blur"
          >
            <motion.p
              key={`${LABELS[index]}-${value}`}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-display text-2xl leading-none text-ink-600 tabular-nums sm:text-[26px]"
            >
              {String(value).padStart(2, '0')}
            </motion.p>
            <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.18em] text-ink-200">{LABELS[index]}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CountdownTilesProps {
  target?: string | Date | null;
  recurring?: boolean;
  compact?: boolean;
  tone?: 'light' | 'dark';
}

/** Live countdown tiles (days / hours / minutes / seconds). */
export function CountdownTiles({ target, recurring = false, compact = false, tone = 'light' }: CountdownTilesProps) {
  const countdown = useCountdown(target, recurring);
  const prefersReduced = useReducedMotion();

  const units = [
    { label: 'Days', value: countdown.days },
    { label: 'Hours', value: countdown.hours },
    { label: 'Mins', value: countdown.minutes },
    { label: 'Secs', value: countdown.seconds },
  ];

  const isDark = tone === 'dark';

  return (
    <div className={compact ? 'grid grid-cols-4 gap-1.5' : 'grid grid-cols-4 gap-2 sm:gap-3'}>
      {units.map((unit) => (
        <div
          key={unit.label}
          className={`rounded-2xl text-center ${compact ? 'px-1 py-2' : 'px-2 py-3'} ${
            isDark
              ? 'border border-white/20 bg-white/10 backdrop-blur'
              : 'border border-edge bg-panel edge-highlight backdrop-blur'
          }`}
        >
          <motion.p
            key={`${unit.label}-${unit.value}`}
            initial={prefersReduced ? undefined : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={`font-display tabular-nums leading-none ${
              compact ? 'text-lg' : 'text-xl sm:text-3xl'
            } ${isDark ? 'text-white' : 'text-ink-600'}`}
          >
            {String(unit.value).padStart(2, '0')}
          </motion.p>
          <p
            className={`mt-1 text-[9px] font-medium uppercase tracking-[0.18em] ${
              isDark ? 'text-white/60' : 'text-ink-200'
            }`}
          >
            {unit.label}
          </p>
        </div>
      ))}
    </div>
  );
}

export default DurationCounter;
