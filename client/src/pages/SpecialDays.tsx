import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CalendarHeart, Heart, Pencil, Plus, Repeat, Sparkles, Trash2 } from 'lucide-react';
import SpecialDateFormModal from '../components/SpecialDateFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import FloatingHearts from '../components/FloatingHearts';
import { CountdownTiles } from '../components/TimePieces';
import { EmptyState } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { Reveal } from '../components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useElapsed } from '../hooks/useTime';
import { getErrorMessage } from '../services/api';
import { specialDateService } from '../services/contentService';
import type { SpecialDate } from '../types';
import { formatDate, nextAnnualOccurrence } from '../utils/date';

export function SpecialDays() {
  const { settings, isAuthenticated } = useAuth();
  const toast = useToast();
  const prefersReduced = useReducedMotion();
  const elapsed = useElapsed(settings?.anniversaryDate);

  const [items, setItems] = useState<SpecialDate[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SpecialDate | null>(null);
  const [deleting, setDeleting] = useState<SpecialDate | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    document.title = 'Special Days · Our Love Story';
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await specialDateService.list());
    } catch (error) {
      toast.error('Could not open our calendar', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const anniversary = settings?.anniversaryDate || '2025-08-01';
  const nextAnniversary = useMemo(() => nextAnnualOccurrence(anniversary), [anniversary]);
  const daysToAnniversary = nextAnniversary
    ? Math.max(0, Math.ceil((nextAnniversary.getTime() - Date.now()) / 86_400_000))
    : 0;

  const handleSaved = (_specialDate: SpecialDate, mode: 'create' | 'update') => {
    setFormOpen(false);
    setEditing(null);
    toast.success(
      mode === 'create' ? 'A new date to celebrate' : 'Special day updated',
      mode === 'create' ? 'We will never let this one slip by.' : 'The countdown has been refreshed.'
    );
    void load();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await specialDateService.remove(deleting._id);
      setItems((current) => current.filter((item) => item._id !== deleting._id));
      toast.success('Date removed', 'Our calendar changed, but the memory stays.');
      setDeleting(null);
    } catch (error) {
      toast.error('Could not remove that date', getErrorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-6 sm:px-6">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <CalendarHeart size={12} /> the calendar of us
          </p>
          <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">Special days</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            Anniversaries, birthdays and the quiet dates only the two of us understand. Every countdown here ticks
            live, second by second, until we get to celebrate again.
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            className="btn-primary shrink-0"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> Add a special day
          </button>
        ) : null}
      </header>

      {/* ── Anniversary hero ─────────────────────────────────────────────── */}
      <Reveal className="mt-8">
        <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-deep-500 via-deep-500 to-deep-600 px-5 py-8 text-white shadow-lift sm:px-10 sm:py-12">
          <FloatingHearts count={10} />
          <div className="pointer-events-none absolute -left-12 top-0 h-48 w-48 rounded-full bg-blush-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-48 w-48 rounded-full bg-cream-200/20 blur-3xl" />

          <div className="relative grid gap-9 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.34em] text-pink-200">
                <Heart size={10} fill="currentColor" strokeWidth={0} /> our anniversary
              </p>
              <h2 className="mt-3 font-display text-3xl leading-tight text-white sm:text-[2.7rem]">
                {formatDate(anniversary) || '1 August 2025'}
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/75">
                The day everything began. {elapsed.years > 0 ? `${elapsed.years} ${elapsed.years === 1 ? 'year' : 'years'}` : `${elapsed.months} ${elapsed.months === 1 ? 'month' : 'months'}`}{' '}
                of us, and we are only just getting started.
              </p>

              <div className="mt-6 flex flex-wrap gap-2.5 sm:gap-3">
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
                  <p className="font-display text-2xl leading-none text-white tabular-nums">{elapsed.totalDays}</p>
                  <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.22em] text-white/60">days together</p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
                  <p className="font-display text-2xl leading-none text-white tabular-nums">
                    {daysToAnniversary}
                  </p>
                  <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.22em] text-white/60">
                    days to our next one
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur">
                  <p className="flex items-center gap-1.5 font-hand text-xl leading-none text-white">
                    forever <Heart size={13} className="text-pink-300" fill="currentColor" strokeWidth={0} />
                  </p>
                  <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.22em] text-white/60">and counting</p>
                </div>
              </div>
            </div>

            <div>
              <p className="text-center text-[10px] font-medium uppercase tracking-[0.3em] text-pink-200">
                counting down to our next anniversary
              </p>
              <div className="mt-4">
                <CountdownTiles target={anniversary} recurring tone="dark" />
              </div>
              <p className="mt-4 text-center font-hand text-2xl text-white/70">
                {nextAnniversary ? formatDate(nextAnniversary, { withWeekday: true }) : ''}
              </p>
            </div>
          </div>
        </section>
      </Reveal>

      {/* ── Date cards ────────────────────────────────────────────────────── */}
      <div className="mt-10">
        {loading ? (
          <HeartLoader fullscreen label="Checking our calendar" />
        ) : items.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((specialDate, index) => {
              const soon = specialDate.daysRemaining !== undefined && specialDate.daysRemaining <= 0;
              return (
                <Reveal key={specialDate._id} delay={Math.min(index, 5) * 0.05}>
                  <motion.article
                    whileHover={prefersReduced ? undefined : { y: -4 }}
                    transition={{ duration: 0.3 }}
                    className="group surface relative flex h-full flex-col overflow-hidden p-5 hover:shadow-lift"
                  >
                    <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-blush-200/50 blur-2xl" />

                    <div className="relative flex items-start justify-between gap-3">
                      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-2xl shadow-soft">
                        {specialDate.emoji || '💖'}
                      </span>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="chip text-[10px] capitalize">{specialDate.type}</span>
                        {index === 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blush-100 px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.16em] text-blush-700">
                            <Sparkles size={9} /> next up
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <h3 className="relative mt-4 font-display text-xl leading-snug text-ink-600">{specialDate.title}</h3>
                    <p className="relative mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-200">
                      <span>{formatDate(specialDate.date)}</span>
                      {specialDate.recurring ? (
                        <span className="inline-flex items-center gap-1">
                          <Repeat size={10} /> every year
                        </span>
                      ) : null}
                    </p>

                    {specialDate.description ? (
                      <p className="relative mt-2 line-clamp-3 text-sm leading-relaxed text-ink-300">
                        {specialDate.description}
                      </p>
                    ) : null}

                    <div className="relative mt-auto pt-4">
                      <CountdownTiles target={specialDate.nextOccurrence || specialDate.date} compact />
                    </div>

                    <div className="relative mt-3 flex items-center justify-between border-t border-blush-200/70 pt-3">
                      <span
                        className={`text-[10px] font-medium uppercase tracking-[0.2em] ${
                          soon ? 'text-blush-700' : 'text-ink-200'
                        }`}
                      >
                        {soon
                          ? 'today! celebrate 💖'
                          : specialDate.daysRemaining !== undefined
                            ? `${specialDate.daysRemaining} ${specialDate.daysRemaining === 1 ? 'day' : 'days'} to go`
                            : 'always counting'}
                      </span>
                      <div className="flex items-center gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        {isAuthenticated ? (
                          <>
                            <button
                              type="button"
                              className="btn-icon h-8 w-8"
                              onClick={() => {
                                setEditing(specialDate);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${specialDate.title}`}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon h-8 w-8 text-blush-700 hover:bg-blush-50"
                              onClick={() => setDeleting(specialDate)}
                              aria-label={`Delete ${specialDate.title}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </motion.article>
                </Reveal>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<CalendarHeart size={26} />}
            title="Our calendar is a blank page"
            description="Birthdays, anniversaries, the first day of spring you both love — add them here and let the countdowns begin."
            action={
              isAuthenticated ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus size={15} /> Add the first date
                </button>
              ) : null
            }
          />
        )}
      </div>

      <SpecialDateFormModal
        open={formOpen}
        specialDate={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove this special day?"
        description={`"${deleting?.title ?? ''}" will disappear from our calendar and its countdown.`}
        confirmLabel="Remove date"
        loading={deleteBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

export default SpecialDays;
