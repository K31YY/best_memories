import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart, MapPin, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import TimelineFormModal from '../components/TimelineFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { EmptyState } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { Reveal } from '../components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { timelineService } from '../services/contentService';
import type { TimelineEvent } from '../types';
import { formatDate, formatShortDate, parseDate } from '../utils/date';

type SortOption = 'earliest' | 'latest';

const SORT_LABELS: Record<SortOption, string> = {
  earliest: 'From the start',
  latest: 'Newest first',
};

export function Timeline() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const prefersReduced = useReducedMotion();

  const [sort, setSort] = useState<SortOption>('earliest');
  const [items, setItems] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TimelineEvent | null>(null);
  const [deleting, setDeleting] = useState<TimelineEvent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    document.title = 'Our Story · Our Love Story';
  }, []);

  const load = useCallback(
    async (nextSort: SortOption) => {
      setLoading(true);
      try {
        setItems(await timelineService.list(nextSort));
      } catch (error) {
        toast.error('Could not open our story', getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void load(sort);
  }, [load, sort]);

  const earliest = useMemo(() => {
    return items.reduce<Date | null>((min, item) => {
      const date = parseDate(item.date);
      if (!date) return min;
      return !min || date < min ? date : min;
    }, null);
  }, [items]);

  const handleSaved = (_event: TimelineEvent, mode: 'create' | 'update') => {
    setFormOpen(false);
    setEditing(null);
    toast.success(
      mode === 'create' ? 'A new chapter is written' : 'Chapter updated',
      mode === 'create' ? 'Our story grew a little more today.' : 'The little details are saved.'
    );
    void load(sort);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await timelineService.remove(deleting._id);
      setItems((current) => current.filter((item) => item._id !== deleting._id));
      toast.success('Chapter removed', 'It will live on in the photos and in us.');
      setDeleting(null);
    } catch (error) {
      toast.error('Could not remove that chapter', getErrorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-6 sm:px-6">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Sparkles size={12} /> our story · chapter by chapter
          </p>
          <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">The story of us</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            The day we met, the first photo, the first trip — the small moments that quietly became the plot of
            everything.
          </p>
          {items.length ? (
            <p className="mt-3 text-[11px] uppercase tracking-[0.22em] text-ink-200">
              {items.length} {items.length === 1 ? 'chapter' : 'chapters'}
              {earliest ? ` · it began on ${formatDate(earliest)}` : ''}
            </p>
          ) : null}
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
            <Plus size={16} /> Add a chapter
          </button>
        ) : null}
      </header>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-full border border-edge bg-panel p-1 shadow-soft backdrop-blur">
          {(Object.keys(SORT_LABELS) as SortOption[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSort(option)}
              className={`relative rounded-full px-3.5 py-1.5 text-[11px] font-medium transition ${
                sort === option ? 'text-ink-600' : 'text-ink-300 hover:text-ink-500'
              }`}
              aria-pressed={sort === option}
            >
              {sort === option && !prefersReduced ? (
                <motion.span
                  layoutId="timeline-sort-pill"
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-blush-100 to-cream-200"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              ) : sort === option ? (
                <span className="absolute inset-0 rounded-full bg-gradient-to-r from-blush-100 to-cream-200" />
              ) : null}
              <span className="relative z-10">{SORT_LABELS[option]}</span>
            </button>
          ))}
        </div>

        <p className="font-hand text-lg text-ink-300">and the best is still unwritten…</p>
      </div>

      <div className="mt-10">
        {loading ? (
          <HeartLoader fullscreen label="Turning the pages" />
        ) : items.length ? (
          <div className="relative pb-2">
            <span className="pointer-events-none absolute left-[1.1rem] top-4 h-[calc(100%-3rem)] w-px bg-gradient-to-b from-blush-400 via-blush-200 to-transparent sm:left-1/2" />

            <div className="space-y-8 sm:space-y-16">
              {items.map((event, index) => {
                const isRight = index % 2 === 1;
                return (
                  <div key={event._id} className="relative">
                    <span className="absolute left-[1.1rem] top-7 z-10 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full border-[3px] border-cream-100 bg-panel-strong text-blush-600 shadow-soft sm:left-1/2">
                      <Heart size={12} fill="currentColor" strokeWidth={0} />
                    </span>

                    <div
                      className={`pl-12 sm:w-1/2 ${
                        isRight ? 'sm:ml-auto sm:pl-12 sm:pr-0' : 'sm:pl-0 sm:pr-12'
                      }`}
                    >
                      <Reveal delay={Math.min(index, 4) * 0.05}>
                        <article className="group surface relative overflow-hidden p-2 transition duration-500 hover:shadow-lift">
                          {event.image?.url ? (
                            <div className="relative overflow-hidden rounded-[1.55rem]">
                              <img
                                src={event.image.thumbUrl || event.image.url}
                                alt={event.title}
                                loading={index < 2 ? 'eager' : 'lazy'}
                                decoding="async"
                                className="aspect-[16/10] w-full object-cover transition-transform duration-[900ms] group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                              <span className="absolute left-3 top-3 rounded-full bg-panel-strong px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-500 backdrop-blur">
                                {formatShortDate(event.date)}
                              </span>
                            </div>
                          ) : null}

                          <div className="p-4 sm:p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-blush-100 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.16em] text-blush-700">
                                {event.type}
                              </span>
                              {!event.image?.url ? (
                                <span className="text-[10px] uppercase tracking-[0.22em] text-ink-200">
                                  {formatShortDate(event.date)}
                                </span>
                              ) : null}
                            </div>

                            <h3 className="mt-3 font-display text-xl leading-snug text-ink-600 sm:text-[22px]">
                              {event.title}
                            </h3>

                            {event.location ? (
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-ink-300">
                                <MapPin size={11} /> {event.location}
                              </p>
                            ) : null}

                            {event.description ? (
                              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-300">
                                {event.description}
                              </p>
                            ) : null}

                            <div className="mt-4 flex items-center justify-between border-t border-blush-200/70 pt-3">
                              <span className="text-[10px] uppercase tracking-[0.26em] text-blush-500">
                                chapter {String(index + 1).padStart(2, '0')}
                              </span>
                              <div className="flex items-center gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                {isAuthenticated ? (
                                  <>
                                    <button
                                      type="button"
                                      className="btn-icon h-8 w-8"
                                      onClick={() => {
                                        setEditing(event);
                                        setFormOpen(true);
                                      }}
                                      aria-label={`Edit ${event.title}`}
                                    >
                                      <Pencil size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-icon h-8 w-8 text-blush-700 hover:bg-blush-50"
                                      onClick={() => setDeleting(event)}
                                      aria-label={`Delete ${event.title}`}
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </article>
                      </Reveal>
                    </div>
                  </div>
                );
              })}
            </div>

            {isAuthenticated ? (
              <div className="mt-12 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                  className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-dashed border-blush-300 bg-panel px-4 py-2.5 text-center text-[10px] uppercase tracking-[0.16em] text-ink-300 backdrop-blur transition hover:bg-panel-hover hover:text-ink-500 sm:px-5 sm:text-[11px] sm:tracking-[0.24em]"
                >
                  <Heart size={11} className="text-blush-500" fill="currentColor" strokeWidth={0} />
                  to be continued · add another chapter
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyState
            icon={<Sparkles size={26} />}
            title="Our story starts with one chapter"
            description="Begin with the day you met — or the day you realised. Everything else will follow, one memory at a time."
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
                  <Plus size={15} /> Write the first chapter
                </button>
              ) : null
            }
          />
        )}
      </div>

      <TimelineFormModal
        open={formOpen}
        event={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Remove this chapter?"
        description={`"${deleting?.title ?? ''}" will be removed from our timeline. This cannot be undone.`}
        confirmLabel="Remove chapter"
        loading={deleteBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

export default Timeline;
