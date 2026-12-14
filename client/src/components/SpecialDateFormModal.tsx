import { useEffect, useState } from 'react';
import { CalendarDays, Loader2, Repeat, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { specialDateService } from '../services/contentService';
import { getErrorMessage } from '../services/api';
import type { SpecialDate } from '../types';
import { toDateInputValue } from '../utils/date';

const EMOJI_CHOICES = ['💖', '💍', '🎂', '✈️', '🌸', '🎉', '🥂', '🌙', '🍰', '💌'];

const TYPE_CHOICES = [
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'milestone', label: 'Milestone' },
  { value: 'custom', label: 'Custom' },
];

interface SpecialDateFormModalProps {
  open: boolean;
  onClose: () => void;
  specialDate?: SpecialDate | null;
  onSaved: (specialDate: SpecialDate, mode: 'create' | 'update') => void;
}

export function SpecialDateFormModal({ open, onClose, specialDate, onSaved }: SpecialDateFormModalProps) {
  const isEdit = Boolean(specialDate);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState('custom');
  const [emoji, setEmoji] = useState('💖');
  const [description, setDescription] = useState('');
  const [recurring, setRecurring] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(specialDate?.title ?? '');
    setDate(toDateInputValue(specialDate?.date ?? new Date()));
    setType(specialDate?.type ?? 'custom');
    setEmoji(specialDate?.emoji || '💖');
    setDescription(specialDate?.description ?? '');
    setRecurring(specialDate?.recurring ?? true);
    setError(null);
    setSaving(false);
  }, [open, specialDate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Give this day a name.');
      return;
    }
    if (!date) {
      setError('Pick the date to celebrate.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        date,
        type,
        emoji,
        description: description.trim(),
        recurring,
      };
      const saved = isEdit && specialDate
        ? await specialDateService.update(specialDate._id, payload)
        : await specialDateService.create(payload);
      onSaved(saved, isEdit ? 'update' : 'create');
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      size="md"
      title={isEdit ? 'Edit this special day' : 'Add a special day'}
      description="Anniversaries, birthdays, and the little dates we refuse to forget."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="special-date-form" className="btn-primary" disabled={saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={15} />}
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add to calendar'}
          </button>
        </div>
      }
    >
      <form id="special-date-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="field-label" htmlFor="special-title">
              Title
            </label>
            <input
              id="special-title"
              className="field"
              value={title}
              maxLength={140}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Our anniversary"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="special-date">
              <CalendarDays size={11} className="mr-1 inline" /> Date
            </label>
            <input
              id="special-date"
              type="date"
              className="field"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>

          <div>
            <span className="field-label">Type</span>
            <select className="field" value={type} onChange={(event) => setType(event.target.value)}>
              {TYPE_CHOICES.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="field-label">Emoji</span>
          <div className="flex flex-wrap gap-1.5">
            {EMOJI_CHOICES.map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => setEmoji(choice)}
                className={`grid h-10 w-10 place-items-center rounded-2xl border text-lg transition ${
                  emoji === choice
                    ? 'border-transparent bg-gradient-to-br from-pink-400 to-pink-600 shadow-soft'
                    : 'border-edge bg-panel hover:bg-panel-hover'
                }`}
                aria-label={`Choose ${choice}`}
              >
                {choice}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="special-description">
            Note
          </label>
          <textarea
            id="special-description"
            className="field min-h-[84px] resize-y leading-relaxed"
            value={description}
            maxLength={1000}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Why this day matters to us"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-blush-200 bg-panel px-4 py-3">
          <button
            type="button"
            role="switch"
            aria-checked={recurring}
            onClick={() => setRecurring((value) => !value)}
            className={`relative h-6 w-11 rounded-full transition ${recurring ? 'bg-pink-500' : 'bg-blush-200'}`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-panel-strong shadow transition-all ${
                recurring ? 'left-[1.4rem]' : 'left-0.5'
              }`}
            />
          </button>
          <span className="flex items-center gap-1.5 text-sm text-ink-400">
            <Repeat size={13} /> Repeats every year
          </span>
        </label>

        {error ? (
          <p role="alert" className="rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

export default SpecialDateFormModal;
