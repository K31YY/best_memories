import { useEffect, useState } from 'react';
import { breakdownMs, elapsedSince, msUntil, nextAnnualOccurrence, parseDate } from '../utils/date';
import type { Duration } from '../utils/date';

/** Live, second-by-second elapsed duration since a date. */
export function useElapsed(start?: string | Date | null): Duration {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return start ? elapsedSince(start, now) : elapsedSince(new Date(), now);
}

export interface CountdownValue {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  target: Date | null;
  isToday: boolean;
}

/** Live countdown, optionally recurring every year. */
export function useCountdown(target?: string | Date | null, recurring = false): CountdownValue {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const base = parseDate(target);
  const resolved = base ? (recurring ? nextAnnualOccurrence(base, now) : base) : null;
  const breakdown = resolved ? breakdownMs(msUntil(resolved, now)) : { days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 };

  return {
    days: breakdown.days,
    hours: breakdown.hours,
    minutes: breakdown.minutes,
    seconds: breakdown.seconds,
    target: resolved,
    isToday: Boolean(
      resolved &&
        resolved.getDate() === now.getDate() &&
        resolved.getMonth() === now.getMonth() &&
        resolved.getFullYear() === now.getFullYear()
    ),
  };
}
