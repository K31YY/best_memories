import { useEffect, useState } from 'react';
import { CalendarDays, ImagePlus, Loader2, MapPin, Sparkles, Trash2, Undo2 } from 'lucide-react';
import Modal from './Modal';
import { timelineService } from '../services/contentService';
import { getErrorMessage } from '../services/api';
import { TIMELINE_TYPES } from '../types';
import type { TimelineEvent } from '../types';
import { toDateInputValue } from '../utils/date';
import { prepareImage } from '../utils/image';

interface TimelineFormModalProps {
  open: boolean;
  onClose: () => void;
  event?: TimelineEvent | null;
  onSaved: (event: TimelineEvent, mode: 'create' | 'update') => void;
}

export function TimelineFormModal({ open, onClose, event, onSaved }: TimelineFormModalProps) {
  const isEdit = Boolean(event);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState<string>('Milestone');
  const [file, setFile] = useState<{ main: File; thumb: File | null; preview: string } | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(event?.title ?? '');
    setDescription(event?.description ?? '');
    setDate(toDateInputValue(event?.date ?? new Date()));
    setLocation(event?.location ?? '');
    setType(event?.type ?? 'Milestone');
    setFile(null);
    setRemoveImage(false);
    setError(null);
    setSaving(false);
  }, [open, event]);

  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.preview);
    },
    [file]
  );

  const handleFile = async (input: React.ChangeEvent<HTMLInputElement>) => {
    const picked = input.target.files?.[0];
    input.target.value = '';
    if (!picked) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(picked.type)) {
      setError('Only JPG, PNG and WebP photos can be added.');
      return;
    }
    if (picked.size > 8 * 1024 * 1024) {
      setError('That photo is larger than 8MB.');
      return;
    }
    if (file) URL.revokeObjectURL(file.preview);
    setError(null);
    const prepared = await prepareImage(picked);
    setFile({ main: prepared.main, thumb: prepared.thumb, preview: URL.createObjectURL(picked) });
    setRemoveImage(false);
  };

  const handleSubmit = async (input: React.FormEvent) => {
    input.preventDefault();
    if (!title.trim()) {
      setError('Give this chapter a title.');
      return;
    }
    if (!date) {
      setError('Pick the date this happened.');
      return;
    }

    setSaving(true);
    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('description', description.trim());
      form.append('date', date);
      form.append('location', location.trim());
      form.append('type', type);
      if (file) {
        form.append('image', file.main);
        if (file.thumb) form.append('imageThumb', file.thumb);
      }
      if (removeImage) form.append('removeImage', 'true');

      const saved = isEdit && event ? await timelineService.update(event._id, form) : await timelineService.create(form);
      if (file) URL.revokeObjectURL(file.preview);
      onSaved(saved, isEdit ? 'update' : 'create');
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  };

  const existingImage = event?.image;
  const showExisting = Boolean(existingImage?.url) && !file;

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      size="lg"
      title={isEdit ? 'Edit this chapter' : 'Add a chapter to our story'}
      description="First dates, first trips, the tiny moments that became everything."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="timeline-form" className="btn-primary" disabled={saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={15} />}
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add chapter'}
          </button>
        </div>
      }
    >
      <form id="timeline-form" onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="field-label" htmlFor="timeline-title">
            Title
          </label>
          <input
            id="timeline-title"
            className="field"
            value={title}
            maxLength={140}
            onChange={(input) => setTitle(input.target.value)}
            placeholder="The day we met"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="timeline-date">
              <CalendarDays size={11} className="mr-1 inline" /> Date
            </label>
            <input
              id="timeline-date"
              type="date"
              className="field"
              value={date}
              onChange={(input) => setDate(input.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="timeline-location">
              <MapPin size={11} className="mr-1 inline" /> Location
            </label>
            <input
              id="timeline-location"
              className="field"
              value={location}
              maxLength={140}
              onChange={(input) => setLocation(input.target.value)}
              placeholder="Lisbon, Portugal"
            />
          </div>
        </div>

        <div>
          <span className="field-label">Kind of moment</span>
          <div className="flex flex-wrap gap-2">
            {TIMELINE_TYPES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                className={`chip ${type === option ? 'chip-active' : 'hover:bg-panel-hover'}`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="timeline-description">
            Story
          </label>
          <textarea
            id="timeline-description"
            className="field min-h-[96px] resize-y leading-relaxed"
            value={description}
            maxLength={2000}
            onChange={(input) => setDescription(input.target.value)}
            placeholder="How did it feel? Who said what? Note it all down."
          />
        </div>

        <div>
          <span className="field-label">Photo (optional)</span>
          <div className="flex items-start gap-3">
            <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-blush-200 bg-panel px-4 py-3 transition hover:border-blush-400 hover:bg-panel-hover">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-blush-100 text-blush-700">
                <ImagePlus size={16} />
              </span>
              <span className="text-sm text-ink-400">{file ? file.main.name : 'Choose a photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleFile} />
            </label>

            {file ? (
              <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-edge">
                <img src={file.preview} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(file.preview);
                    setFile(null);
                  }}
                  className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-panel-strong text-blush-700"
                  aria-label="Remove selected photo"
                >
                  <Trash2 size={10} />
                </button>
              </div>
            ) : showExisting ? (
              <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-edge">
                <img
                  src={existingImage?.thumbUrl || existingImage?.url}
                  alt=""
                  className={`h-full w-full object-cover ${removeImage ? 'opacity-30' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setRemoveImage((value) => !value)}
                  className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-panel-strong text-blush-700"
                  aria-label={removeImage ? 'Keep current photo' : 'Remove current photo'}
                >
                  {removeImage ? <Undo2 size={10} /> : <Trash2 size={10} />}
                </button>
              </div>
            ) : null}
          </div>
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

export default TimelineFormModal;
