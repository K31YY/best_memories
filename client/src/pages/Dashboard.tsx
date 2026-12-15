import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarHeart,
  Camera,
  Database,
  Heart,
  Images,
  LayoutDashboard,
  Mail,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import PhotoCard from '../components/PhotoCard';
import ImageLightbox from '../components/ImageLightbox';
import PhotoFormModal from '../components/PhotoFormModal';
import TimelineFormModal from '../components/TimelineFormModal';
import LetterFormModal from '../components/LetterFormModal';
import SpecialDateFormModal from '../components/SpecialDateFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import ProfilePanel from '../components/ProfilePanel';
import { EmptyState } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import {
  dashboardService,
  letterService,
  photoService,
  specialDateService,
  timelineService,
} from '../services/contentService';
import type { LightboxItem } from '../components/ImageLightbox';
import type { DashboardData, Letter, Photo, SpecialDate, TimelineEvent } from '../types';
import { formatBytes, formatDate, formatShortDate } from '../utils/date';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'photos', label: 'Photos', icon: Images },
  { key: 'timeline', label: 'Timeline', icon: Sparkles },
  { key: 'letters', label: 'Letters', icon: Mail },
  { key: 'dates', label: 'Special days', icon: CalendarHeart },
  { key: 'profile', label: 'Profile', icon: UserRound },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export function Dashboard() {
  const toast = useToast();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get('tab');
  const tab: TabKey = TABS.some((item) => item.key === requestedTab) ? (requestedTab as TabKey) : 'overview';

  const setTab = useCallback(
    (key: TabKey) => {
      setSearchParams(key === 'overview' ? {} : { tab: key }, { replace: true });
    },
    [setSearchParams]
  );

  const [data, setData] = useState<DashboardData | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [dates, setDates] = useState<SpecialDate[]>([]);
  const [loading, setLoading] = useState(true);

  const [photoFormOpen, setPhotoFormOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<Photo | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<TimelineEvent | null>(null);
  const [eventBusy, setEventBusy] = useState(false);

  const [letterFormOpen, setLetterFormOpen] = useState(false);
  const [editingLetter, setEditingLetter] = useState<Letter | null>(null);
  const [deletingLetter, setDeletingLetter] = useState<Letter | null>(null);
  const [letterBusy, setLetterBusy] = useState(false);

  const [dateFormOpen, setDateFormOpen] = useState(false);
  const [editingDate, setEditingDate] = useState<SpecialDate | null>(null);
  const [deletingDate, setDeletingDate] = useState<SpecialDate | null>(null);
  const [dateBusy, setDateBusy] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    document.title = 'Dashboard · Our Love Story';
  }, []);

  const loadAll = useCallback(
    async (showLoader: boolean) => {
      if (showLoader) setLoading(true);

      const [dashboardResult, photoResult, eventResult, letterResult, dateResult] = await Promise.allSettled([
        dashboardService.get(),
        photoService.list({ sort: 'newest', limit: 100 }),
        timelineService.list('latest'),
        letterService.list(),
        specialDateService.list(),
      ]);

      if (dashboardResult.status === 'fulfilled') setData(dashboardResult.value);
      if (photoResult.status === 'fulfilled') setPhotos(photoResult.value.items);
      if (eventResult.status === 'fulfilled') setEvents(eventResult.value);
      if (letterResult.status === 'fulfilled') setLetters(letterResult.value);
      if (dateResult.status === 'fulfilled') setDates(dateResult.value);

      if ([dashboardResult, photoResult, eventResult, letterResult, dateResult].some((result) => result.status === 'rejected')) {
        toast.error('Part of the archive did not load', 'Please refresh the page in a moment.');
      }

      setLoading(false);
    },
    [toast]
  );

  useEffect(() => {
    void loadAll(true);
  }, [loadAll]);

  const gallery = tab === 'photos' ? photos : data?.recentPhotos ?? [];

  const lightboxItems = useMemo<LightboxItem[]>(
    () => gallery.flatMap((photo) => photo.images.map((image) => ({ photo, image }))),
    [gallery]
  );

  const openGalleryPhoto = (photo: Photo) => {
    const index = lightboxItems.findIndex((item) => item.photo._id === photo._id);
    setLightboxIndex(index >= 0 ? index : 0);
  };

  const quickAdd = (key: Exclude<TabKey, 'overview' | 'profile'>) => {
    setTab(key);
    if (key === 'photos') {
      setEditingPhoto(null);
      setPhotoFormOpen(true);
    }
    if (key === 'timeline') {
      setEditingEvent(null);
      setEventFormOpen(true);
    }
    if (key === 'letters') {
      setEditingLetter(null);
      setLetterFormOpen(true);
    }
    if (key === 'dates') {
      setEditingDate(null);
      setDateFormOpen(true);
    }
  };

  const handlePhotoDelete = async () => {
    if (!deletingPhoto) return;
    setPhotoBusy(true);
    try {
      await photoService.remove(deletingPhoto._id);
      setPhotos((current) => current.filter((photo) => photo._id !== deletingPhoto._id));
      setDeletingPhoto(null);
      toast.success('Memory deleted', 'The photos were removed from storage too.');
      void loadAll(false);
    } catch (error) {
      toast.error('Could not delete that memory', getErrorMessage(error));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleEventDelete = async () => {
    if (!deletingEvent) return;
    setEventBusy(true);
    try {
      await timelineService.remove(deletingEvent._id);
      setEvents((current) => current.filter((event) => event._id !== deletingEvent._id));
      setDeletingEvent(null);
      toast.success('Chapter removed', 'Our timeline has been updated.');
      void loadAll(false);
    } catch (error) {
      toast.error('Could not remove that chapter', getErrorMessage(error));
    } finally {
      setEventBusy(false);
    }
  };

  const handleLetterDelete = async () => {
    if (!deletingLetter) return;
    setLetterBusy(true);
    try {
      await letterService.remove(deletingLetter._id);
      setLetters((current) => current.filter((letter) => letter._id !== deletingLetter._id));
      setDeletingLetter(null);
      toast.success('Letter removed', 'Some words stay only in memory.');
      void loadAll(false);
    } catch (error) {
      toast.error('Could not remove that letter', getErrorMessage(error));
    } finally {
      setLetterBusy(false);
    }
  };

  const handleDateDelete = async () => {
    if (!deletingDate) return;
    setDateBusy(true);
    try {
      await specialDateService.remove(deletingDate._id);
      setDates((current) => current.filter((item) => item._id !== deletingDate._id));
      setDeletingDate(null);
      toast.success('Special day removed', 'Our calendar has been updated.');
      void loadAll(false);
    } catch (error) {
      toast.error('Could not remove that date', getErrorMessage(error));
    } finally {
      setDateBusy(false);
    }
  };

  const firstName = user?.name?.split(' ')[0] || 'love';

  const stats: { label: string; value: string | number; hint: string; icon: LucideIcon }[] = data
    ? [
        { label: 'Photos', value: data.counts.photos, hint: `${data.counts.images} image files`, icon: Camera },
        { label: 'Favourites', value: data.counts.favoritePhotos, hint: 'marked with love', icon: Heart },
        { label: 'Timeline', value: data.counts.timelineEvents, hint: 'chapters of us', icon: Sparkles },
        { label: 'Letters', value: data.counts.letters, hint: 'written for you', icon: Mail },
        { label: 'Special days', value: data.counts.specialDates, hint: 'to celebrate', icon: CalendarHeart },
        {
          label: 'Storage',
          value: formatBytes(data.counts.storageBytes),
          hint: data.storage.mode === 'cloudinary' ? 'on Cloudinary' : data.storage.mode === 'r2' ? 'on Cloudflare R2' : data.storage.mode === 'kv' ? 'on Cloudflare KV' : 'local disk',
          icon: Database,
        },
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-6 sm:px-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <LayoutDashboard size={12} /> the control room
          </p>
          <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">Our little archive</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-300">
            Welcome back, {firstName}. Every number on this page is a moment we decided was worth keeping.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/memories" className="btn-secondary px-4 py-2.5 text-xs">
            <Images size={14} /> Open gallery
          </Link>
          <Link to="/" className="btn-primary px-4 py-2.5 text-xs">
            <Heart size={14} fill="currentColor" strokeWidth={0} /> Visit home
          </Link>
        </div>
      </header>

      <nav className="mt-7 flex flex-wrap items-center gap-1 rounded-3xl border border-edge bg-panel p-1.5 shadow-soft backdrop-blur sm:flex-nowrap sm:overflow-x-auto sm:rounded-full">
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium transition sm:px-3.5 sm:text-[12px] ${
                active ? 'text-ink-600' : 'text-ink-300 hover:text-ink-500'
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="dashboard-tab-pill"
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-blush-100 to-cream-200 edge-highlight"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              ) : null}
              <item.icon size={13} className="relative z-10" />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-7">
        {loading ? (
          <HeartLoader fullscreen label="Opening the archive" />
        ) : (
          <>
            {/* ── Overview ─────────────────────────────────────────────────── */}
            {tab === 'overview' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  {stats.map((stat, index) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.04 }}
                      className="surface relative overflow-hidden p-4 sm:p-5"
                    >
                      <div className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full bg-blush-200/50 blur-2xl" />
                      <div className="relative flex items-start justify-between">
                        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-blush-700">
                          <stat.icon size={17} />
                        </span>
                        <p className="font-display text-2xl leading-none text-ink-600 tabular-nums sm:text-3xl">{stat.value}</p>
                      </div>
                      <p className="relative mt-4 text-[11px] font-medium uppercase tracking-[0.18em] text-ink-400 sm:tracking-[0.22em]">
                        {stat.label}
                      </p>
                      <p className="relative mt-1 line-clamp-2 text-[11px] text-ink-200">{stat.hint}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="surface flex flex-wrap items-center gap-2 p-4">
                  <p className="mr-auto text-[10px] font-medium uppercase tracking-[0.26em] text-ink-200">quick add</p>
                  <button type="button" className="chip hover:bg-panel-hover" onClick={() => quickAdd('photos')}>
                    <Plus size={11} /> A memory
                  </button>
                  <button type="button" className="chip hover:bg-panel-hover" onClick={() => quickAdd('timeline')}>
                    <Plus size={11} /> A chapter
                  </button>
                  <button type="button" className="chip hover:bg-panel-hover" onClick={() => quickAdd('letters')}>
                    <Plus size={11} /> A letter
                  </button>
                  <button type="button" className="chip hover:bg-panel-hover" onClick={() => quickAdd('dates')}>
                    <Plus size={11} /> A special day
                  </button>
                </div>

                <div className="grid gap-6 lg:grid-cols-[1.55fr_0.45fr]">
                  <section className="surface p-5 sm:p-6">
                    <SectionHeader
                      title="Recent uploads"
                      description="The latest photographs that joined our gallery."
                      action={
                        <button type="button" className="btn-secondary px-4 py-2 text-[11px]" onClick={() => setTab('photos')}>
                          Manage all
                        </button>
                      }
                    />

                    {data?.recentPhotos.length ? (
                      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                        {data.recentPhotos.map((photo) => (
                          <PhotoCard
                            key={photo._id}
                            photo={photo}
                            onOpen={() => openGalleryPhoto(photo)}
                            onEdit={() => {
                              setEditingPhoto(photo);
                              setPhotoFormOpen(true);
                            }}
                            onDelete={() => setDeletingPhoto(photo)}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 text-sm leading-relaxed text-ink-300">
                        No photographs yet — the first one is always the sweetest.
                      </p>
                    )}
                  </section>

                  <aside className="surface p-5 sm:p-6">
                    <p className="eyebrow flex items-center gap-1.5">
                      <Database size={11} /> storage
                    </p>
                    <p className="mt-3 font-display text-2xl leading-none text-ink-600">
                      {formatBytes(data?.counts.storageBytes)}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-200">across {data?.counts.images ?? 0} image files</p>

                    <dl className="mt-5 space-y-2.5 text-[11px] text-ink-300">
                      <div className="flex items-center justify-between gap-3">
                        <dt>Where</dt>
                        <dd className="font-medium capitalize text-ink-500">{data?.storage.mode ?? 'local'}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt>Max file size</dt>
                        <dd className="font-medium text-ink-500">{data?.storage.maxFileSizeMb ?? 8} MB</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt>Formats</dt>
                        <dd className="font-medium uppercase text-ink-500">
                          {(data?.storage.allowedFormats ?? ['jpg', 'png', 'webp']).join(' · ')}
                        </dd>
                      </div>
                    </dl>

                    <p className="mt-5 rounded-2xl border border-blush-200/70 bg-panel px-3 py-2.5 text-[11px] leading-relaxed text-ink-300">
                      Anyone with the link can browse this gallery — only you can add or remove what is in it.
                    </p>
                  </aside>
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                  <MiniList
                    icon={<Mail size={15} />}
                    title="Latest letters"
                    empty="No letters yet."
                    action={
                      <Link to="/letters" className="text-[11px] font-medium text-blush-700 hover:text-blush-600">
                        Open letters
                      </Link>
                    }
                  >
                    {(data?.recentLetters ?? []).map((letter) => (
                      <div key={letter._id} className="flex items-start gap-3">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blush-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink-500">{letter.title}</p>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-ink-200">
                            {formatShortDate(letter.writtenAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </MiniList>

                  <MiniList
                    icon={<Sparkles size={15} />}
                    title="Latest chapters"
                    empty="No chapters yet."
                    action={
                      <Link to="/timeline" className="text-[11px] font-medium text-blush-700 hover:text-blush-600">
                        Open timeline
                      </Link>
                    }
                  >
                    {(data?.latestEvents ?? []).map((event) => (
                      <div key={event._id} className="flex items-start gap-3">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blush-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink-500">{event.title}</p>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-ink-200">
                            {formatShortDate(event.date)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </MiniList>

                  <MiniList
                    icon={<CalendarHeart size={15} />}
                    title="Coming up"
                    empty="No dates to count down."
                    action={
                      <Link to="/special-days" className="text-[11px] font-medium text-blush-700 hover:text-blush-600">
                        Open calendar
                      </Link>
                    }
                  >
                    {(data?.upcomingDates ?? []).map((item) => (
                      <div key={item._id} className="flex items-start gap-3">
                        <span className="text-base leading-none">{item.emoji || '💖'}</span>
                        <div className="min-w-0">
                          <p className="truncate text-sm text-ink-500">{item.title}</p>
                          <p className="text-[10px] uppercase tracking-[0.18em] text-ink-200">
                            {formatDate(item.date)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </MiniList>
                </div>
              </div>
            ) : null}

            {/* ── Photos ───────────────────────────────────────────────────── */}
            {tab === 'photos' ? (
              <section>
                <SectionHeader
                  title="Manage photos"
                  description={`${photos.length} ${photos.length === 1 ? 'memory' : 'memories'} in our collection.`}
                  action={
                    <button
                      type="button"
                      className="btn-primary px-4 py-2.5 text-xs"
                      onClick={() => {
                        setEditingPhoto(null);
                        setPhotoFormOpen(true);
                      }}
                    >
                      <Plus size={14} /> Add memory
                    </button>
                  }
                />

                {photos.length ? (
                  <div className="masonry mt-6">
                    {photos.map((photo, index) => (
                      <PhotoCard
                        key={photo._id}
                        photo={photo}
                        eager={index < 3}
                        onOpen={() => openGalleryPhoto(photo)}
                        onEdit={() => {
                          setEditingPhoto(photo);
                          setPhotoFormOpen(true);
                        }}
                        onDelete={() => setDeletingPhoto(photo)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-6">
                    <EmptyState
                      icon={<Images size={26} />}
                      title="No memories uploaded yet"
                      description="Add the photograph you both keep coming back to — the rest will follow."
                      action={
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            setEditingPhoto(null);
                            setPhotoFormOpen(true);
                          }}
                        >
                          <Plus size={15} /> Add our first memory
                        </button>
                      }
                    />
                  </div>
                )}
              </section>
            ) : null}

            {/* ── Timeline ─────────────────────────────────────────────────── */}
            {tab === 'timeline' ? (
              <section>
                <SectionHeader
                  title="Manage timeline"
                  description={`${events.length} ${events.length === 1 ? 'chapter' : 'chapters'} of our story.`}
                  action={
                    <button
                      type="button"
                      className="btn-primary px-4 py-2.5 text-xs"
                      onClick={() => {
                        setEditingEvent(null);
                        setEventFormOpen(true);
                      }}
                    >
                      <Plus size={14} /> Add chapter
                    </button>
                  }
                />

                {events.length ? (
                  <div className="mt-6 space-y-3">
                    {events.map((event) => (
                      <div key={event._id} className="surface flex items-center gap-4 p-3 sm:p-4">
                        {event.image?.url ? (
                          <img
                            src={event.image.thumbUrl || event.image.url}
                            alt={event.title}
                            loading="lazy"
                            className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                          />
                        ) : (
                          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blush-100 text-blush-700">
                            <Sparkles size={18} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-ink-200">
                            {formatShortDate(event.date)} · {event.type}
                          </p>
                          <p className="truncate font-display text-lg leading-snug text-ink-600">{event.title}</p>
                          {event.location ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-200">
                              <MapPin size={10} /> {event.location}
                            </p>
                          ) : null}
                        </div>
                        <RowActions
                          label={event.title}
                          onEdit={() => {
                            setEditingEvent(event);
                            setEventFormOpen(true);
                          }}
                          onDelete={() => setDeletingEvent(event)}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6">
                    <EmptyState
                      icon={<Sparkles size={26} />}
                      title="Our timeline is empty"
                      description="Start with the day you met, then let the chapters pile up."
                      action={
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            setEditingEvent(null);
                            setEventFormOpen(true);
                          }}
                        >
                          <Plus size={15} /> Write the first chapter
                        </button>
                      }
                    />
                  </div>
                )}
              </section>
            ) : null}

            {/* ── Letters ──────────────────────────────────────────────────── */}
            {tab === 'letters' ? (
              <section>
                <SectionHeader
                  title="Manage letters"
                  description={`${letters.length} ${letters.length === 1 ? 'letter' : 'letters'} kept safe.`}
                  action={
                    <button
                      type="button"
                      className="btn-primary px-4 py-2.5 text-xs"
                      onClick={() => {
                        setEditingLetter(null);
                        setLetterFormOpen(true);
                      }}
                    >
                      <Plus size={14} /> Write a letter
                    </button>
                  }
                />

                {letters.length ? (
                  <div className="mt-6 space-y-3">
                    {letters.map((letter) => (
                      <div key={letter._id} className="surface flex items-center gap-4 p-3 sm:p-4">
                        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-blush-700">
                          <Mail size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-ink-200">
                            {formatShortDate(letter.writtenAt)} · {letter.from || 'me'} → {letter.to || 'you'}
                          </p>
                          <p className="truncate font-display text-lg leading-snug text-ink-600">{letter.title}</p>
                          {letter.isSealed ? (
                            <p className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-blush-600">sealed</p>
                          ) : null}
                        </div>
                        <RowActions
                          label={letter.title}
                          onEdit={() => {
                            setEditingLetter(letter);
                            setLetterFormOpen(true);
                          }}
                          onDelete={() => setDeletingLetter(letter)}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6">
                    <EmptyState
                      icon={<Mail size={26} />}
                      title="No letters yet"
                      description="Write something you would never say out loud. It will wait for you here."
                      action={
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            setEditingLetter(null);
                            setLetterFormOpen(true);
                          }}
                        >
                          <Plus size={15} /> Write the first letter
                        </button>
                      }
                    />
                  </div>
                )}
              </section>
            ) : null}

            {/* ── Special days ─────────────────────────────────────────────── */}
            {tab === 'dates' ? (
              <section>
                <SectionHeader
                  title="Manage special days"
                  description={`${dates.length} ${dates.length === 1 ? 'date' : 'dates'} on our calendar.`}
                  action={
                    <button
                      type="button"
                      className="btn-primary px-4 py-2.5 text-xs"
                      onClick={() => {
                        setEditingDate(null);
                        setDateFormOpen(true);
                      }}
                    >
                      <Plus size={14} /> Add special day
                    </button>
                  }
                />

                {dates.length ? (
                  <div className="mt-6 space-y-3">
                    {dates.map((item) => (
                      <div key={item._id} className="surface flex items-center gap-4 p-3 sm:p-4">
                        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-2xl">
                          {item.emoji || '💖'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-ink-200">
                            {formatShortDate(item.date)} · {item.type}
                            {item.recurring ? ' · every year' : ''}
                          </p>
                          <p className="truncate font-display text-lg leading-snug text-ink-600">{item.title}</p>
                        </div>
                        <span className="hidden shrink-0 rounded-full bg-blush-100 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-blush-700 sm:inline">
                          {item.daysRemaining !== undefined ? `${item.daysRemaining} days` : 'counting'}
                        </span>
                        <RowActions
                          label={item.title}
                          onEdit={() => {
                            setEditingDate(item);
                            setDateFormOpen(true);
                          }}
                          onDelete={() => setDeletingDate(item)}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-6">
                    <EmptyState
                      icon={<CalendarHeart size={26} />}
                      title="No special days yet"
                      description="Anniversaries, birthdays and the dates only the two of you understand."
                      action={
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            setEditingDate(null);
                            setDateFormOpen(true);
                          }}
                        >
                          <Plus size={15} /> Add the first date
                        </button>
                      }
                    />
                  </div>
                )}
              </section>
            ) : null}

            {/* ── Profile ──────────────────────────────────────────────────── */}
            {tab === 'profile' ? <ProfilePanel /> : null}
          </>
        )}
      </div>

      {lightboxIndex !== null && lightboxItems.length ? (
        <ImageLightbox
          items={lightboxItems}
          index={Math.min(lightboxIndex, lightboxItems.length - 1)}
          onClose={() => setLightboxIndex(null)}
          onIndexChange={setLightboxIndex}
        />
      ) : null}

      <PhotoFormModal
        open={photoFormOpen}
        photo={editingPhoto}
        onClose={() => {
          setPhotoFormOpen(false);
          setEditingPhoto(null);
        }}
        onSaved={(_photo, mode) => {
          setPhotoFormOpen(false);
          setEditingPhoto(null);
          toast.success(mode === 'create' ? 'Memory saved' : 'Memory updated', 'Our gallery is up to date.');
          void loadAll(false);
        }}
      />

      <TimelineFormModal
        open={eventFormOpen}
        event={editingEvent}
        onClose={() => {
          setEventFormOpen(false);
          setEditingEvent(null);
        }}
        onSaved={(_event, mode) => {
          setEventFormOpen(false);
          setEditingEvent(null);
          toast.success(mode === 'create' ? 'Chapter added' : 'Chapter updated', 'Our story is up to date.');
          void loadAll(false);
        }}
      />

      <LetterFormModal
        open={letterFormOpen}
        letter={editingLetter}
        onClose={() => {
          setLetterFormOpen(false);
          setEditingLetter(null);
        }}
        onSaved={(_letter, mode) => {
          setLetterFormOpen(false);
          setEditingLetter(null);
          toast.success(mode === 'create' ? 'Letter saved' : 'Letter updated', 'Your words are safe with us.');
          void loadAll(false);
        }}
      />

      <SpecialDateFormModal
        open={dateFormOpen}
        specialDate={editingDate}
        onClose={() => {
          setDateFormOpen(false);
          setEditingDate(null);
        }}
        onSaved={(_date, mode) => {
          setDateFormOpen(false);
          setEditingDate(null);
          toast.success(mode === 'create' ? 'Special day added' : 'Special day updated', 'Our calendar is up to date.');
          void loadAll(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingPhoto)}
        title="Delete this memory?"
        description={`"${deletingPhoto?.title ?? ''}" and its photos will be removed from storage. This cannot be undone.`}
        confirmLabel="Delete memory"
        loading={photoBusy}
        onConfirm={() => void handlePhotoDelete()}
        onCancel={() => setDeletingPhoto(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingEvent)}
        title="Remove this chapter?"
        description={`"${deletingEvent?.title ?? ''}" will disappear from our timeline.`}
        confirmLabel="Remove chapter"
        loading={eventBusy}
        onConfirm={() => void handleEventDelete()}
        onCancel={() => setDeletingEvent(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingLetter)}
        title="Remove this letter?"
        description={`"${deletingLetter?.title ?? ''}" will be removed forever.`}
        confirmLabel="Remove letter"
        loading={letterBusy}
        onConfirm={() => void handleLetterDelete()}
        onCancel={() => setDeletingLetter(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingDate)}
        title="Remove this special day?"
        description={`"${deletingDate?.title ?? ''}" will vanish from our calendar.`}
        confirmLabel="Remove date"
        loading={dateBusy}
        onConfirm={() => void handleDateDelete()}
        onCancel={() => setDeletingDate(null)}
      />
    </div>
  );
}

function SectionHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-xl leading-snug sm:text-2xl">{title}</h2>
        {description ? <p className="mt-1 text-xs leading-relaxed text-ink-300">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

function MiniList({
  icon,
  title,
  action,
  empty,
  children,
}: {
  icon: ReactNode;
  title: string;
  action?: ReactNode;
  empty: string;
  children: ReactNode;
}) {
  const hasItems = Array.isArray(children) ? children.length > 0 : Boolean(children);

  return (
    <section className="surface p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-blush-700">
          {icon}
          <h3 className="text-[13px] font-medium uppercase tracking-[0.18em] text-ink-400">{title}</h3>
        </div>
        {action}
      </div>
      <div className="mt-4 space-y-3">
        {hasItems ? children : <p className="text-xs leading-relaxed text-ink-200">{empty}</p>}
      </div>
    </section>
  );
}

function RowActions({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button type="button" className="btn-icon h-9 w-9" onClick={onEdit} aria-label={`Edit ${label}`}>
        <Pencil size={13} />
      </button>
      <button
        type="button"
        className="btn-icon h-9 w-9 text-blush-700 hover:bg-blush-50"
        onClick={onDelete}
        aria-label={`Delete ${label}`}
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

export default Dashboard;
