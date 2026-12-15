import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  CalendarHeart,
  Camera,
  ChevronDown,
  Heart,
  Images,
  Mail,
  MapPin,
  Plus,
  Sparkles,
} from 'lucide-react';
import DurationCounter, { CountdownTiles } from '../components/TimePieces';
import FloatingHearts from '../components/FloatingHearts';
import PhotoCard from '../components/PhotoCard';
import ImageLightbox from '../components/ImageLightbox';
import { Reveal } from '../components/PageTransition';
import { SectionHeading } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { useAuth } from '../context/AuthContext';
import { useElapsed } from '../hooks/useTime';
import { useToast } from '../context/ToastContext';
import { dashboardService, letterService, photoService, specialDateService, timelineService } from '../services/contentService';
import type { LightboxItem } from '../components/ImageLightbox';
import type { DashboardData, Letter, Photo, SpecialDate, TimelineEvent } from '../types';
import { formatDate, formatShortDate } from '../utils/date';

export function Home() {
  const { settings, user, isAuthenticated } = useAuth();
  const toast = useToast();
  const prefersReduced = useReducedMotion();
  const elapsed = useElapsed(settings?.anniversaryDate);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [dates, setDates] = useState<SpecialDate[]>([]);
  const [counts, setCounts] = useState<DashboardData['counts'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const you = settings?.yourName || user?.name || 'keiyy';
  const partner = settings?.partnerName || 'raseiyy';
  const headline = settings?.tagline || 'Every Moment With You Is My Favorite Memory.';

  useEffect(() => {
    document.title = 'sokhy & rasy · Home';
  }, []);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const [photoResult, timelineResult, letterResult, dateResult, dashboardResult] = await Promise.allSettled([
        photoService.list({ sort: 'newest', limit: 8 }),
        timelineService.list('latest'),
        letterService.list(),
        specialDateService.list(),
        dashboardService.get(),
      ]);

      if (!alive) return;

      if (photoResult.status === 'fulfilled') setPhotos(photoResult.value.items);
      if (timelineResult.status === 'fulfilled') setEvents(timelineResult.value.slice(0, 3));
      if (letterResult.status === 'fulfilled') setLetters(letterResult.value.slice(0, 2));
      if (dateResult.status === 'fulfilled') setDates(dateResult.value.slice(0, 3));
      if (dashboardResult.status === 'fulfilled') setCounts(dashboardResult.value.counts);

      if ([photoResult, timelineResult, letterResult, dateResult].some((result) => result.status === 'rejected')) {
        toast.error('Some memories did not load', 'Please refresh the page in a moment.');
      }
      setLoading(false);
    };

    void load();
    return () => {
      alive = false;
    };
  }, [toast]);

  const lightboxItems = useMemo<LightboxItem[]>(
    () => photos.flatMap((photo) => photo.images.map((image) => ({ photo, image }))),
    [photos]
  );

  const openPhoto = (photo: Photo) => {
    const index = lightboxItems.findIndex((item) => item.photo._id === photo._id);
    setLightboxIndex(index >= 0 ? index : 0);
  };

  const heroImage = settings?.heroImage;
  const latestLetter = letters[0];
  const nextDate = dates[0];

  return (
    <div className="relative overflow-x-clip">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-4 sm:px-6 sm:pb-20 sm:pt-8 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
          <div className="relative">
            <motion.span
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-edge bg-panel px-3.5 py-1.5 text-[9px] font-medium uppercase tracking-[0.2em] text-ink-400 shadow-soft backdrop-blur sm:px-4 sm:text-[10px] sm:tracking-[0.28em]"
            >
              <Heart size={10} className="text-blush-600" fill="currentColor" strokeWidth={0} />
              {you} &amp; {partner} · since {formatDate(settings?.anniversaryDate) || '1 August 2025'}
            </motion.span>

            <motion.h1
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 text-balance break-words text-[2.45rem] leading-[1.03] tracking-tight text-ink-600 sm:text-[3.4rem] lg:text-[3.7rem]"
            >
              {headline.split(' ').map((word, index) => {
                const isAccent = /favorite|favourite|memory/i.test(word);
                return (
                  <span key={`${word}-${index}`} className={isAccent ? 'font-display italic text-blush-700' : ''}>
                    {word}{' '}
                  </span>
                );
              })}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.18 }}
              className="mt-5 max-w-lg text-sm leading-relaxed text-ink-300 sm:text-base"
            >
              A little universe built for the two of us — photographs that still smell like that day, letters
              written far too late at night, and every ordinary moment that quietly became my favourite.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.28 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link to="/memories" className="btn-primary group">
                <Images size={16} />
                Explore Our Memories
                <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
              </Link>
              <Link to="/letters" className="btn-secondary">
                <Mail size={15} />
                Read our letters
              </Link>
            </motion.div>

            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11px] text-ink-300">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={12} className="text-blush-500" />
                {counts ? `${counts.photos} memories kept` : 'memories kept safely'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart size={12} className="text-blush-500" fill="currentColor" strokeWidth={0} />
                {elapsed.totalDays} days of us
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={12} className="text-blush-500" />
                just the two of us
              </span>
            </div>
          </div>

          {/* Hero photo */}
          <div className="relative mx-auto w-full max-w-md">
            <FloatingHearts count={9} compact />

            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, rotate: 4 }}
              animate={{ opacity: 1, scale: 1, rotate: 2.2 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <div className="absolute -inset-2.5 rounded-[3rem] border border-edge bg-panel backdrop-blur-sm sm:-inset-4" />
              <div className="absolute -inset-2.5 rounded-[3.5rem] border border-dashed border-blush-300/70 sm:-inset-5 lg:-inset-7" />

              <div className="relative aspect-[4/5] overflow-hidden rounded-[2.6rem] border-[6px] border-white bg-gradient-to-br from-blush-200 via-cream-200 to-blush-300 shadow-lift">
                {heroImage?.url ? (
                  <img
                    src={heroImage.url}
                    alt={`${you} and ${partner}`}
                    className="h-full w-full object-cover"
                    loading="eager"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-8 text-center">
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-panel-strong text-blush-600 shadow-soft">
                      <Heart size={26} fill="currentColor" strokeWidth={0} />
                    </span>
                    <p className="font-hand text-3xl leading-tight text-ink-500">
                      our photo <br /> goes here
                    </p>
                    <p className="text-[11px] leading-relaxed text-ink-300">
                      {isAuthenticated
                        ? 'Upload your favourite picture of the two of you in profile settings.'
                        : 'The photograph we love most will live here soon.'}
                    </p>
                    {isAuthenticated ? (
                      <Link to="/dashboard?tab=profile#hero-photo" className="btn-secondary px-4 py-2 text-xs">
                        <Plus size={13} /> Add our photo
                      </Link>
                    ) : null}
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-white/10" />

                {/* Once a hero exists the card itself becomes the only obvious
                    place to replace it, so the owner gets a quiet shortcut. */}
                {isAuthenticated && heroImage?.url ? (
                  <Link
                    to="/dashboard?tab=profile#hero-photo"
                    className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-panel-strong/90 px-3 py-2 text-[11px] font-medium text-ink-500 shadow-soft backdrop-blur transition hover:bg-panel-strong hover:text-ink-600"
                  >
                    <Camera size={13} />
                    Change photo
                  </Link>
                ) : null}
              </div>

              <motion.div
                animate={prefersReduced ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -bottom-6 -left-4 rounded-2xl border border-edge bg-panel-strong px-4 py-3 shadow-lift backdrop-blur sm:-left-10"
              >
                <p className="font-display text-2xl leading-none text-ink-600">{elapsed.totalDays}</p>
                <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.22em] text-blush-600">days together</p>
              </motion.div>

              <motion.div
                animate={prefersReduced ? undefined : { y: [0, 7, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
                className="absolute -right-1 top-6 rounded-full border border-edge bg-panel-strong px-3.5 py-2 shadow-soft backdrop-blur sm:-right-3 lg:-right-5"
              >
                <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-400">
                  <Heart size={10} className="text-blush-600" fill="currentColor" strokeWidth={0} /> forever
                </p>
              </motion.div>
            </motion.div>
          </div>
        </div>

        <motion.div
          animate={prefersReduced ? undefined : { y: [0, 8, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute bottom-0 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-ink-200 lg:flex"
        >
          <span className="text-[9px] uppercase tracking-[0.34em]">scroll to wander</span>
          <span className="flex h-9 w-5 items-start justify-center rounded-full border border-ink-200/60 p-1">
            <span className="h-2 w-1 rounded-full bg-blush-500" />
            <ChevronDown size={10} className="absolute mt-5 text-ink-200" />
          </span>
        </motion.div>
      </section>

      {/* ── Duration counter ─────────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-4xl px-5">
        <DurationCounter start={settings?.anniversaryDate} />
      </section>

      {/* ── Recent memories ──────────────────────────────────────────────── */}
      <section className="mx-auto mt-20 w-full max-w-6xl px-5 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            align="left"
            eyebrow="Latest keepsakes"
            title="Moments we keep coming back to"
            subtitle="A few recent photographs from our shared gallery — the full collection lives behind one tap."
          />
          <Link to="/memories" className="btn-secondary shrink-0 px-5 py-2.5 text-xs">
            View all memories <ArrowRight size={14} />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <HeartLoader label="Gathering our moments" />
          ) : photos.length ? (
            <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
              {photos.slice(0, 8).map((photo, index) => (
                <PhotoCard
                  key={photo._id}
                  photo={photo}
                  eager={index < 2}
                  onOpen={() => openPhoto(photo)}
                />
              ))}
            </div>
          ) : (
            <div className="surface flex flex-col items-center gap-4 px-6 py-14 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-blush-100 text-blush-700">
                <Images size={22} />
              </span>
              <h3 className="text-xl">Our gallery is waiting for its first photo</h3>
              <p className="max-w-sm text-sm text-ink-300">
                Upload the picture you both love the most — the one you keep showing to everyone.
              </p>
              <Link to="/memories" className="btn-primary px-5 py-2.5 text-xs">
                <Plus size={14} /> Add our first memory
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ── Story + letter ───────────────────────────────────────────────── */}
      <section className="mx-auto mt-20 w-full max-w-6xl px-5 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal className="surface relative overflow-hidden p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-blush-200/60 blur-2xl" />
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow flex items-center gap-1.5">
                  <Sparkles size={11} /> our story
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl">Chapters we wrote without knowing</h2>
              </div>
              <Link to="/timeline" className="btn-icon shrink-0" aria-label="Open our timeline">
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="mt-6 space-y-4">
              {events.length ? (
                events.map((event) => (
                  <div key={event._id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-blush-100 text-[11px] font-medium text-blush-700">
                        {event.type === 'Trip' ? '✈' : event.type === 'Birthday' ? '🎂' : '♥'}
                      </span>
                      <span className="mt-1 h-full w-px bg-gradient-to-b from-blush-300 to-transparent" />
                    </div>
                    <div className="pb-3">
                      <p className="text-[10px] uppercase tracking-[0.22em] text-ink-200">{formatShortDate(event.date)}</p>
                      <p className="mt-1 font-display text-lg leading-snug text-ink-600">{event.title}</p>
                      {event.description ? (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-300">{event.description}</p>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink-300">
                  No chapters yet — start with the day you met, and let the story unfold from there.
                </p>
              )}
            </div>

            <Link to="/timeline" className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-blush-700 hover:text-blush-600">
              Walk through our timeline <ArrowRight size={13} />
            </Link>
          </Reveal>

          <Reveal delay={0.08} className="surface relative overflow-hidden p-6 sm:p-8">
            <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-cream-300/80 blur-2xl" />
            <p className="eyebrow flex items-center gap-1.5">
              <Mail size={11} /> a love letter
            </p>

            {latestLetter ? (
              <>
                <h2 className="mt-2 line-clamp-2 font-display text-2xl leading-snug sm:text-[26px]">{latestLetter.title}</h2>
                <p className="mt-1 text-[10px] uppercase tracking-[0.22em] text-ink-200">
                  {formatShortDate(latestLetter.writtenAt)} · {latestLetter.from || 'me'} → {latestLetter.to || 'you'}
                </p>
                <p className="paper mt-4 line-clamp-[7] rounded-2xl border border-blush-200/70 p-4 font-hand text-[21px] leading-tight text-ink-500">
                  {latestLetter.body}
                </p>
              </>
            ) : (
              <div className="mt-4 flex flex-col items-start gap-3">
                <h2 className="font-display text-2xl leading-snug">The first letter is still unwritten</h2>
                <p className="text-sm leading-relaxed text-ink-300">
                  Tell {partner} something you would never say out loud. It will be waiting here, always.
                </p>
              </div>
            )}

            <Link to="/letters" className="btn-secondary mt-5 px-5 py-2.5 text-xs">
              <Heart size={13} fill="currentColor" strokeWidth={0} />
              {latestLetter ? 'Read all our letters' : 'Write the first letter'}
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Special days ─────────────────────────────────────────────────── */}
      <section className="mx-auto mt-20 w-full max-w-6xl px-5 sm:px-6">
        <SectionHeading
          eyebrow="Dates that matter"
          title="The calendar of us"
          subtitle="Counting down to the days that make our year feel like ours."
        />

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dates.length ? (
            dates.map((specialDate) => (
              <Reveal key={specialDate._id}>
                <div className="surface h-full overflow-hidden p-5">
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-xl shadow-soft">
                      {specialDate.emoji || '💖'}
                    </span>
                    <span className="chip text-[10px] capitalize">{specialDate.type}</span>
                  </div>
                  <h3 className="mt-4 font-display text-xl leading-snug">{specialDate.title}</h3>
                  <p className="mt-1 text-[11px] text-ink-200">{formatDate(specialDate.nextOccurrence || specialDate.date)}</p>
                  <div className="mt-4">
                    <CountdownTiles target={specialDate.nextOccurrence || specialDate.date} compact />
                  </div>
                </div>
              </Reveal>
            ))
          ) : (
            <Reveal className="sm:col-span-2 lg:col-span-3">
              <div className="surface flex flex-col items-center gap-3 px-6 py-12 text-center">
                <CalendarHeart size={26} className="text-blush-500" />
                <h3 className="text-lg">Add the days we never want to miss</h3>
                <p className="max-w-sm text-sm text-ink-300">
                  Anniversaries, birthdays, and the quiet dates only we understand.
                </p>
                <Link to="/special-days" className="btn-secondary px-5 py-2.5 text-xs">
                  <Plus size={13} /> Add a special day
                </Link>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* ── Closing band ─────────────────────────────────────────────────── */}
      <section className="mx-auto mt-20 w-full max-w-6xl px-5 sm:px-6">
        <Reveal className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-deep-500 via-deep-500 to-deep-600 px-7 py-12 text-center shadow-lift sm:px-12 sm:py-16">
          <FloatingHearts count={8} />
          <div className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-blush-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -right-10 bottom-0 h-40 w-40 rounded-full bg-cream-200/20 blur-3xl" />

          <p className="relative text-[10px] font-medium uppercase tracking-[0.34em] text-pink-200">
            {nextDate ? `${nextDate.daysRemaining ?? 0} days until ${nextDate.title}` : 'always counting'}
          </p>
          <h2 className="relative mx-auto mt-4 max-w-2xl text-balance font-display text-3xl leading-tight text-white sm:text-[2.6rem]">
            Of all the places I could be, I still choose wherever you are.
          </h2>
          <p className="relative mx-auto mt-4 max-w-lg text-sm leading-relaxed text-white/70">
            {you} &amp; {partner} — thank you for being my favourite hello and my hardest goodbye.
          </p>
          <div className="relative mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/memories" className="btn bg-cream-100 px-6 py-3 text-ink-600 shadow-soft transition hover:-translate-y-0.5">
              <Images size={15} /> {isAuthenticated ? 'Add a new memory' : 'Explore our memories'}
            </Link>
            <Link
              to="/letters"
              className="btn border border-white/25 px-6 py-3 text-white transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              <Mail size={15} /> Write a letter
            </Link>
          </div>
        </Reveal>
      </section>

      {lightboxIndex !== null && lightboxItems.length ? (
        <ImageLightbox
          items={lightboxItems}
          index={Math.min(lightboxIndex, lightboxItems.length - 1)}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      ) : null}
    </div>
  );
}

export default Home;
