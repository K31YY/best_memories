import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Heart, Images, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import PhotoCard from '../components/PhotoCard';
import PhotoFormModal from '../components/PhotoFormModal';
import ImageLightbox from '../components/ImageLightbox';
import ConfirmDialog from '../components/ConfirmDialog';
import { EmptyState } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { photoService } from '../services/contentService';
import type { LightboxItem } from '../components/ImageLightbox';
import { PHOTO_CATEGORIES } from '../types';
import type { Photo, PhotoListResult } from '../types';

type SortOption = 'newest' | 'oldest' | 'title';

const SORT_LABELS: Record<SortOption, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  title: 'A → Z',
};

export function Memories() {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<SortOption>('newest');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [items, setItems] = useState<Photo[]>([]);
  const [meta, setMeta] = useState<PhotoListResult['meta'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Photo | null>(null);
  const [deleting, setDeleting] = useState<Photo | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    document.title = 'Our Memories · Our Love Story';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (page: number, replace: boolean) => {
      if (replace) setLoading(true);
      else setLoadingMore(true);

      try {
        const result = await photoService.list({
          q: debouncedQuery || undefined,
          category: category === 'All' ? undefined : category,
          favorite: favoritesOnly || undefined,
          sort,
          page,
          limit: 24,
        });

        setMeta(result.meta);
        setItems((current) => (replace ? result.items : [...current, ...result.items.filter((item) => !current.some((existing) => existing._id === item._id))]));
      } catch (error) {
        toast.error('Could not load memories', getErrorMessage(error));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, debouncedQuery, favoritesOnly, sort, toast]
  );

  useEffect(() => {
    void load(1, true);
  }, [load]);

  const lightboxItems = useMemo<LightboxItem[]>(
    () => items.flatMap((photo) => photo.images.map((image) => ({ photo, image }))),
    [items]
  );

  const openPhoto = (photo: Photo) => {
    const index = lightboxItems.findIndex((item) => item.photo._id === photo._id);
    setLightboxIndex(index >= 0 ? index : 0);
  };

  const handleSaved = (_photo: Photo, mode: 'create' | 'update') => {
    setFormOpen(false);
    setEditing(null);
    toast.success(mode === 'create' ? 'Memory saved' : 'Memory updated', 'It is safe with us now.');
    void load(1, true);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await photoService.remove(deleting._id);
      setItems((current) => current.filter((photo) => photo._id !== deleting._id));
      setMeta((current) => (current ? { ...current, total: Math.max(0, current.total - 1) } : current));
      setLightboxIndex(null);
      toast.success('Memory removed', 'The photos have been deleted from storage too.');
      setDeleting(null);
    } catch (error) {
      toast.error('Could not delete that memory', getErrorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  const activeFilters = (debouncedQuery ? 1 : 0) + (category !== 'All' ? 1 : 0) + (favoritesOnly ? 1 : 0);
  const total = meta?.total ?? items.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-6 sm:px-6">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Images size={12} /> the gallery
          </p>
          <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">Our Memories</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            Every photograph here is a little proof that we were happy. Search by a word, a place, or the way someone
            smiled that day.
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
            <Plus size={16} /> Add a memory
          </button>
        ) : null}
      </header>

      <div className="surface mt-8 flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-200" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search a title, place or little detail..."
              className="field pl-11"
              aria-label="Search memories"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink-200 hover:bg-blush-100 hover:text-ink-500"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <SlidersHorizontal size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-200" />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortOption)}
                className="field appearance-none py-2.5 pl-8 pr-8 text-xs"
                aria-label="Sort memories"
              >
                {(Object.keys(SORT_LABELS) as SortOption[]).map((option) => (
                  <option key={option} value={option}>
                    {SORT_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setFavoritesOnly((value) => !value)}
              className={`chip ${favoritesOnly ? 'chip-active' : 'hover:bg-panel-hover'}`}
              aria-pressed={favoritesOnly}
            >
              <Heart size={11} fill={favoritesOnly ? 'currentColor' : 'none'} strokeWidth={favoritesOnly ? 0 : 2} />
              Favourites
            </button>
          </div>
        </div>

        <div className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`chip shrink-0 ${category === 'All' ? 'chip-active' : 'hover:bg-panel-hover'}`}
          >
            All memories
          </button>
          {PHOTO_CATEGORIES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCategory(option)}
              className={`chip shrink-0 ${category === option ? 'chip-active' : 'hover:bg-panel-hover'}`}
            >
              {option}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-200">
          <span>
            {total} {total === 1 ? 'memory' : 'memories'} found
            {activeFilters ? ` · ${activeFilters} filter${activeFilters > 1 ? 's' : ''} active` : ''}
          </span>
          {activeFilters ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('All');
                setFavoritesOnly(false);
              }}
              className="inline-flex items-center gap-1 text-blush-700 hover:text-blush-600"
            >
              <X size={11} /> clear filters
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-8">
        {loading ? (
          <HeartLoader fullscreen label="Opening our album" />
        ) : items.length ? (
          <>
            <div className="masonry">
              <AnimatePresence initial={false}>
                {items.map((photo, index) => (
                  <PhotoCard
                    key={photo._id}
                    photo={photo}
                    eager={index < 3}
                    onOpen={() => openPhoto(photo)}
                    onEdit={
                      isAuthenticated
                        ? () => {
                            setEditing(photo);
                            setFormOpen(true);
                          }
                        : undefined
                    }
                    onDelete={isAuthenticated ? () => setDeleting(photo) : undefined}
                  />
                ))}
              </AnimatePresence>
            </div>

            {meta?.hasMore ? (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  className="btn-secondary px-6 py-3"
                  onClick={() => void load((meta?.page ?? 1) + 1, false)}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading more love...' : 'Load more memories'}
                </button>
              </div>
            ) : (
              <p className="mt-10 text-center font-hand text-xl text-ink-200">that&apos;s all of them… for now</p>
            )}
          </>
        ) : (
          <EmptyState
            icon={<Images size={26} />}
            title={activeFilters ? 'No memories match that search' : 'Our gallery is waiting'}
            description={
              activeFilters
                ? 'Try a different word, another category, or clear your filters to see everything again.'
                : isAuthenticated
                  ? 'Upload the first photograph of us — the one you would rescue in a fire.'
                  : 'The album is still empty — come back soon to see our first photograph.'
            }
            action={
              activeFilters ? (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setQuery('');
                    setCategory('All');
                    setFavoritesOnly(false);
                  }}
                >
                  Clear filters
                </button>
              ) : isAuthenticated ? (
                <button type="button" className="btn-primary" onClick={() => setFormOpen(true)}>
                  <Plus size={15} /> Add our first memory
                </button>
              ) : null
            }
          />
        )}
      </div>

      <PhotoFormModal
        open={formOpen}
        photo={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this memory?"
        description={`"${deleting?.title ?? ''}" and its photos will be removed permanently, including the files in storage. This cannot be undone.`}
        confirmLabel="Delete memory"
        loading={deleteBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
      />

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

export default Memories;
