import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { Letter } from '../types';
import { formatDate } from '../utils/date';

interface EnvelopeCardProps {
  letter: Letter;
  onOpen: () => void;
}

/** Closed envelope with a wax seal — used in the letters grid. */
export function EnvelopeCard({ letter, onOpen }: EnvelopeCardProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={prefersReduced ? undefined : { y: -6 }}
      whileTap={{ scale: 0.99 }}
      className="group relative w-full overflow-hidden rounded-[26px] border border-edge bg-panel p-2 text-left shadow-soft transition duration-500 hover:shadow-lift"
      aria-label={`Open letter: ${letter.title}`}
    >
      <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-blush-200 via-cream-200 to-blush-300 p-5">
        <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/25 blur-xl" />

        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-500 backdrop-blur">
            {letter.isSealed ? 'sealed' : 'a letter'}
          </span>
          <span className="font-hand text-lg text-ink-400">{formatDate(letter.writtenAt)}</span>
        </div>

        <div className="relative mt-6 rounded-2xl border border-edge bg-cream-50/85 p-4 shadow-soft backdrop-blur-sm transition duration-500 group-hover:-translate-y-1">
          <p className="font-display text-lg leading-snug text-ink-600">{letter.title}</p>
          <p className="mt-2 line-clamp-3 font-hand text-[19px] leading-tight text-ink-400">{letter.body}</p>
          <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-ink-300">
            <span>
              {letter.from || 'me'} → {letter.to || 'you'}
            </span>
            <span className="text-blush-600">open</span>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-4 bottom-3 h-8 rounded-b-[18px] bg-gradient-to-t from-blush-400/70 to-transparent" />

        <span className="absolute -bottom-3 left-1/2 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full bg-gradient-to-br from-pink-600 to-pink-700 text-white shadow-soft">
          <Heart size={16} fill="currentColor" strokeWidth={0} />
        </span>
      </div>
    </motion.button>
  );
}

interface EnvelopeOpeningProps {
  letter: Letter;
  onEdit?: () => void;
  onDelete?: () => void;
  onClose: () => void;
}

const TYPE_SPEED_MS = 18;

/** Full letter reading experience with envelope opening + typewriter reveal. */
export function EnvelopeOpening({ letter, onEdit, onDelete, onClose }: EnvelopeOpeningProps) {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState<'envelope' | 'letter'>(letter.isSealed ? 'envelope' : 'letter');
  const [typed, setTyped] = useState(prefersReduced ? letter.body.length : 0);

  useEffect(() => {
    setStage(letter.isSealed ? 'envelope' : 'letter');
    setTyped(prefersReduced ? letter.body.length : 0);
  }, [letter._id, letter.isSealed, letter.body, prefersReduced]);

  useEffect(() => {
    if (stage !== 'letter' || prefersReduced) return undefined;
    if (typed >= letter.body.length) return undefined;

    const step = Math.max(1, Math.round(letter.body.length / 900));
    const timer = window.setInterval(() => {
      setTyped((current) => Math.min(letter.body.length, current + step));
    }, TYPE_SPEED_MS);

    return () => window.clearInterval(timer);
  }, [stage, typed, letter.body, prefersReduced]);

  return (
    <div className="relative">
      <AnimatePresence mode="wait">
        {stage === 'envelope' ? (
          <motion.div
            key="envelope"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="flex flex-col items-center py-6"
          >
            <div className="relative h-52 w-full max-w-md" style={{ perspective: 1200 }}>
              <motion.div
                className="absolute inset-0 rounded-3xl bg-gradient-to-br from-blush-200 via-blush-300 to-blush-400 shadow-lift"
                animate={prefersReduced ? undefined : { rotate: [0, -1.2, 1.2, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.div
                className="absolute inset-x-0 top-0 h-1/2 origin-top rounded-t-3xl bg-gradient-to-b from-blush-300 to-blush-200"
                style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
                animate={prefersReduced ? undefined : { rotateX: [0, -12, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <div className="absolute inset-4 rounded-2xl border border-white/40" />
              <button
                type="button"
                onClick={() => setStage('letter')}
                className="absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gradient-to-br from-pink-600 to-pink-700 text-white shadow-lift transition hover:scale-105"
                aria-label="Break the seal and read"
              >
                <Heart size={26} fill="currentColor" strokeWidth={0} />
              </button>
              <p className="absolute inset-x-0 bottom-5 text-center font-hand text-xl text-ink-500/80">
                break the seal to read
              </p>
            </div>
            <p className="mt-6 text-center text-xs uppercase tracking-[0.3em] text-ink-200">for {letter.to || 'you'}</p>
          </motion.div>
        ) : (
          <motion.article
            key="letter"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 26, rotateX: -8 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="paper relative overflow-hidden rounded-3xl border border-blush-200/70 p-6 shadow-soft sm:p-9"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/70 to-transparent" />
            <header className="relative">
              <p className="text-[10px] font-medium uppercase tracking-[0.32em] text-blush-600">
                {formatDate(letter.writtenAt)}
              </p>
              <h3 className="mt-2 font-display text-2xl leading-tight text-ink-600 sm:text-3xl">{letter.title}</h3>
              <p className="mt-2 font-hand text-xl text-ink-400">
                {letter.from ? `from ${letter.from}` : 'from me'} {letter.to ? `to ${letter.to}` : 'to you'}
              </p>
            </header>

            <div className="relative mt-6 max-h-[46vh] overflow-y-auto pr-1">
              <p className="whitespace-pre-wrap font-hand text-2xl leading-[1.55] text-ink-500">
                {letter.body.slice(0, typed)}
                {typed < letter.body.length ? <span className="ml-0.5 inline-block h-5 w-0.5 animate-pulse bg-blush-500 align-middle" /> : null}
              </p>

              <div className={`mt-8 flex items-end justify-end transition-opacity duration-700 ${typed >= letter.body.length ? 'opacity-100' : 'opacity-0'}`}>
                <div className="text-right">
                  <p className="font-hand text-2xl text-ink-500">{letter.from || 'me'}</p>
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.24em] text-blush-600">
                    with all my love <Heart size={10} fill="currentColor" strokeWidth={0} />
                  </span>
                </div>
              </div>
            </div>

            <footer className="relative mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-blush-200/70 pt-4">
              <p className="text-[10px] uppercase tracking-[0.24em] text-ink-200">kept forever</p>
              <div className="flex items-center gap-2">
                {typed < letter.body.length ? (
                  <button
                    type="button"
                    onClick={() => setTyped(letter.body.length)}
                    className="text-[11px] text-ink-300 underline decoration-blush-300 underline-offset-4 hover:text-ink-500"
                  >
                    Show all
                  </button>
                ) : null}
                {onEdit ? (
                  <button type="button" className="btn-ghost text-[12px]" onClick={onEdit}>
                    Edit
                  </button>
                ) : null}
                {onDelete ? (
                  <button
                    type="button"
                    className="btn-ghost text-[12px] text-blush-700 hover:bg-blush-50"
                    onClick={onDelete}
                  >
                    Delete
                  </button>
                ) : null}
                <button type="button" className="btn-secondary px-4 py-2 text-[12px]" onClick={onClose}>
                  Close
                </button>
              </div>
            </footer>
          </motion.article>
        )}
      </AnimatePresence>
    </div>
  );
}

export default EnvelopeCard;
