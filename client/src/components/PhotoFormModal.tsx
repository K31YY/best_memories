import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Heart, ImagePlus, Loader2, MapPin, RefreshCw, Trash2, Undo2 } from 'lucide-react';
import Modal from './Modal';
import { getUploadLimits, photoService } from '../services/contentService';
import type { UploadLimits } from '../services/contentService';
import { getErrorMessage } from '../services/api';
import { PHOTO_CATEGORIES } from '../types';
import type { Photo } from '../types';
import { toDateInputValue } from '../utils/date';
import { prepareImage } from '../utils/image';

interface PhotoFormModalProps {
  open: boolean;
  onClose: () => void;
  photo?: Photo | null;
  onSaved: (photo: Photo, mode: 'create' | 'update') => void;
}

const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const DEFAULT_LIMITS: UploadLimits = { maxFiles: 10, maxFileSizeMb: 8, maxRequestBytes: 4 * 1024 * 1024 };

interface PendingFile {
  file: File;
  thumb: File | null;
  preview: string;
}

export function PhotoFormModal({ open, onClose, photo, onSaved }: PhotoFormModalProps) {
  const isEdit = Boolean(photo);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Daily Memories');
  const [takenAt, setTakenAt] = useState(toDateInputValue(new Date()));
  const [location, setLocation] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [replaceAll, setReplaceAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [limits, setLimits] = useState(DEFAULT_LIMITS);
  // Id of a memory already created by a partially failed upload, so a retry
  // appends the remaining photos instead of creating a duplicate.
  const [partialId, setPartialId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(photo?.title ?? '');
    setDescription(photo?.description ?? '');
    setCategory(photo?.category ?? 'Daily Memories');
    setTakenAt(toDateInputValue(photo?.takenAt ?? new Date()));
    setLocation(photo?.location ?? '');
    setFavorite(photo?.favorite ?? false);
    setFiles([]);
    setRemovedIds([]);
    setReplaceAll(false);
    setError(null);
    setSaving(false);
    setPartialId(null);
    setProgress(null);
  }, [open, photo]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    void getUploadLimits().then((value) => {
      if (active) setLimits(value);
    });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(
    () => () => {
      files.forEach((item) => URL.revokeObjectURL(item.preview));
    },
    [files]
  );

  const existingImages = useMemo(() => photo?.images ?? [], [photo]);
  const remainingExisting = existingImages.filter((image) => !removedIds.includes(String(image._id)));

  const [preparing, setPreparing] = useState(false);

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!picked.length) return;

    const accepted: File[] = [];
    for (const file of picked) {
      if (!ACCEPTED.includes(file.type)) {
        setError('Only JPG, PNG and WebP photos can be added.');
        continue;
      }
      if (file.size > limits.maxFileSizeMb * 1024 * 1024) {
        setError(`"${file.name}" is larger than ${limits.maxFileSizeMb}MB.`);
        continue;
      }
      accepted.push(file);
    }
    if (!accepted.length) return;

    setError(null);
    setPreparing(true);
    try {
      // Hosted APIs cap request bodies, so large camera files are shrunk here.
      const next: PendingFile[] = [];
      for (const file of accepted) {
        const prepared = await prepareImage(file);
        next.push({ file: prepared.main, thumb: prepared.thumb, preview: URL.createObjectURL(file) });
      }
      setFiles((current) => [...current, ...next]);
    } finally {
      setPreparing(false);
    }
  };

  const removePending = (preview: string) => {
    setFiles((current) => {
      const target = current.find((item) => item.preview === preview);
      if (target) URL.revokeObjectURL(target.preview);
      return current.filter((item) => item.preview !== preview);
    });
  };

  const toggleRemoved = (id?: string) => {
    if (!id) return;
    setRemovedIds((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Give this memory a title.');
      return;
    }
    if (!isEdit && files.length === 0) {
      setError('Choose at least one photo to keep this memory.');
      return;
    }
    if (isEdit && replaceAll && files.length === 0) {
      setError('Select the new photos that should replace the current ones.');
      return;
    }
    if (isEdit && !replaceAll && files.length === 0 && remainingExisting.length === 0) {
      setError('A memory needs at least one photo.');
      return;
    }

    setSaving(true);
    // The API caps both the file count and the request size (hosted platforms
    // reject oversized bodies), so the selection is split into batches that fit
    // both: the first one creates the memory (or applies the field edits), the
    // rest append photos to it.
    const batchSize = Math.max(1, limits.maxFiles);
    const budget = Math.max(256 * 1024, limits.maxRequestBytes - 64 * 1024);
    const batches: PendingFile[][] = [];
    let batch: PendingFile[] = [];
    let batchBytes = 0;
    for (const item of files) {
      const itemBytes = item.file.size + (item.thumb?.size ?? 0);
      const full = batch.length >= batchSize;
      const overBudget = batch.length > 0 && batchBytes + itemBytes > budget;
      if (full || overBudget) {
        batches.push(batch);
        batch = [];
        batchBytes = 0;
      }
      batch.push(item);
      batchBytes += itemBytes;
    }
    if (batch.length) batches.push(batch);
    if (!batches.length) batches.push([]);

    let targetId = photo?._id ?? partialId ?? null;
    let uploaded = 0;
    let saved: Photo | null = null;
    setProgress({ done: 0, total: batches.length });

    try {
      for (const batch of batches) {
        const form = new FormData();
        if (uploaded === 0) {
          form.append('title', title.trim());
          form.append('description', description.trim());
          form.append('category', category);
          if (takenAt) form.append('takenAt', takenAt);
          form.append('location', location.trim());
          form.append('favorite', String(favorite));
          if (isEdit && replaceAll) form.append('replaceImages', 'true');
          if (isEdit && removedIds.length) form.append('removeImageIds', JSON.stringify(removedIds));
        }
        // The server pairs `thumbs` with `images` by index, so thumbnails are
        // only sent when every photo in this batch has one.
        const sendThumbs = batch.length > 0 && batch.every((item) => item.thumb);
        batch.forEach((item) => {
          form.append('images', item.file);
          if (sendThumbs) form.append('thumbs', item.thumb as File);
        });

        if (targetId) {
          saved = await photoService.update(targetId, form);
        } else {
          saved = await photoService.create(form);
          targetId = saved._id;
          setPartialId(saved._id);
        }

        uploaded += 1;
        setProgress({ done: uploaded, total: batches.length });
      }

      files.forEach((item) => URL.revokeObjectURL(item.preview));
      if (saved) onSaved(saved, isEdit ? 'update' : 'create');
    } catch (submitError) {
      const message = getErrorMessage(submitError);
      setError(
        uploaded > 0 && uploaded < batches.length
          ? `${message} The photos from ${uploaded} of ${batches.length} batches are already saved — try again to add the rest.`
          : message
      );
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      size="lg"
      title={isEdit ? 'Edit this memory' : 'Add a new memory'}
      description={
        isEdit
          ? 'Adjust the words, the date, or swap the photos — the moment stays ours.'
          : 'Upload one or more photos, then wrap them in a little story.'
      }
      footer={
        <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-ink-200">
            JPG · PNG · WebP · up to {limits.maxFileSizeMb}MB each
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="photo-form" className="btn-primary" disabled={saving || preparing}>
              {saving || preparing ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Heart size={15} fill="currentColor" strokeWidth={0} />
              )}
              {preparing
                ? 'Optimising photos...'
                : progress
                  ? progress.total > 1
                    ? `Uploading ${Math.min(progress.done + 1, progress.total)}/${progress.total}...`
                    : 'Saving...'
                  : isEdit
                    ? 'Save changes'
                    : 'Save memory'}
            </button>
          </div>
        </div>
      }
    >
      <form id="photo-form" onSubmit={handleSubmit} className="space-y-6">
        {isEdit ? (
          <div>
            <div className="flex items-center justify-between">
              <span className="field-label mb-0">Current photos</span>
              <label className="flex items-center gap-2 text-[11px] text-ink-300">
                <RefreshCw size={12} className={replaceAll ? 'text-blush-600' : ''} />
                Replace all on save
                <button
                  type="button"
                  role="switch"
                  aria-checked={replaceAll}
                  onClick={() => setReplaceAll((value) => !value)}
                  className={`relative h-5 w-9 rounded-full transition ${replaceAll ? 'bg-pink-500' : 'bg-blush-200'}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-panel-strong shadow transition-all ${
                      replaceAll ? 'left-[1.15rem]' : 'left-0.5'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {existingImages.map((image) => {
                const removed = removedIds.includes(String(image._id));
                return (
                  <div
                    key={String(image._id) || image.publicId}
                    className={`group relative aspect-square overflow-hidden rounded-2xl border border-edge ${
                      removed ? 'opacity-40' : ''
                    }`}
                  >
                    <img src={image.thumbUrl || image.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    <button
                      type="button"
                      onClick={() => toggleRemoved(String(image._id))}
                      className="absolute bottom-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-panel-strong text-ink-400 shadow-soft transition hover:text-ink-600"
                      aria-label={removed ? 'Keep this photo' : 'Remove this photo'}
                    >
                      {removed ? <Undo2 size={12} /> : <Trash2 size={12} />}
                    </button>
                    {replaceAll ? (
                      <span className="absolute inset-x-0 top-0 bg-black/60 py-1 text-center text-[9px] uppercase tracking-widest text-white">
                        will be replaced
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <div>
          <span className="field-label">{isEdit ? 'Add more photos' : 'Photos'}</span>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-blush-200 bg-panel px-6 py-8 text-center transition hover:border-blush-400 hover:bg-panel-hover">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-blush-100 text-blush-700">
              <ImagePlus size={19} />
            </span>
            <span className="text-sm font-medium text-ink-500">Choose photos</span>
            <span className="text-[11px] text-ink-200">Drag & drop is not required — tap to browse</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={handleFiles} />
          </label>
          <p className="mt-2 text-[11px] text-ink-200">
            Add as many photos as you like — photos are optimised, then saved {limits.maxFiles} at a time.
          </p>

          <AnimatePresence>
            {files.length ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 grid grid-cols-3 gap-2 overflow-hidden sm:grid-cols-5"
              >
                {files.map((item) => (
                  <motion.div
                    key={item.preview}
                    layout
                    className="relative aspect-square overflow-hidden rounded-2xl border border-edge"
                  >
                    <img src={item.preview} alt={item.file.name} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePending(item.preview)}
                      className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-panel-strong text-blush-700 shadow-soft"
                      aria-label={`Remove ${item.file.name}`}
                    >
                      <Trash2 size={11} />
                    </button>
                  </motion.div>
                ))}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="photo-title">
              Title
            </label>
            <input
              id="photo-title"
              className="field"
              value={title}
              maxLength={140}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Golden hour on the pier"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="photo-date">
              <CalendarDays size={11} className="mr-1 inline" /> Memory date
            </label>
            <input
              id="photo-date"
              type="date"
              className="field"
              value={takenAt}
              onChange={(event) => setTakenAt(event.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="photo-location">
              <MapPin size={11} className="mr-1 inline" /> Location
            </label>
            <input
              id="photo-location"
              className="field"
              value={location}
              maxLength={140}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Where were you?"
            />
          </div>

          <div className="sm:col-span-2">
            <span className="field-label">Category</span>
            <div className="flex flex-wrap gap-2">
              {PHOTO_CATEGORIES.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setCategory(option)}
                  className={`chip ${category === option ? 'chip-active' : 'hover:bg-panel-hover'}`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="photo-description">
              Description
            </label>
            <textarea
              id="photo-description"
              className="field min-h-[104px] resize-y leading-relaxed"
              value={description}
              maxLength={2000}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What made this moment unforgettable?"
            />
          </div>

          <label className="sm:col-span-2 flex cursor-pointer items-center gap-3 rounded-2xl border border-blush-200 bg-panel px-4 py-3">
            <button
              type="button"
              role="switch"
              aria-checked={favorite}
              onClick={() => setFavorite((value) => !value)}
              className={`relative h-6 w-11 rounded-full transition ${favorite ? 'bg-pink-500' : 'bg-blush-200'}`}
            >
              <span
                className={`absolute top-0.5 grid h-5 w-5 place-items-center rounded-full bg-panel-strong text-blush-600 shadow transition-all ${
                  favorite ? 'left-[1.4rem]' : 'left-0.5'
                }`}
              >
                <Heart size={10} fill="currentColor" strokeWidth={0} />
              </span>
            </button>
            <span className="text-sm text-ink-400">Mark as a favourite memory</span>
          </label>
        </div>

        {error ? (
          <p role="alert" className="rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

export default PhotoFormModal;
