import { useEffect, useState } from 'react';
import { Lock, Loader2, Mail, Send } from 'lucide-react';
import Modal from './Modal';
import { letterService } from '../services/contentService';
import { getErrorMessage } from '../services/api';
import type { Letter } from '../types';
import { toDateInputValue } from '../utils/date';

interface LetterFormModalProps {
  open: boolean;
  onClose: () => void;
  letter?: Letter | null;
  defaults?: { from?: string; to?: string };
  onSaved: (letter: Letter, mode: 'create' | 'update') => void;
}

export function LetterFormModal({ open, onClose, letter, defaults, onSaved }: LetterFormModalProps) {
  const isEdit = Boolean(letter);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [writtenAt, setWrittenAt] = useState('');
  const [isSealed, setIsSealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(letter?.title ?? '');
    setBody(letter?.body ?? '');
    setFrom(letter?.from || defaults?.from || '');
    setTo(letter?.to || defaults?.to || '');
    setWrittenAt(toDateInputValue(letter?.writtenAt ?? new Date()));
    setIsSealed(letter?.isSealed ?? false);
    setError(null);
    setSaving(false);
  }, [open, letter, defaults?.from, defaults?.to]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('Every letter deserves a title.');
      return;
    }
    if (!body.trim()) {
      setError('Write a few words before sealing it.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        body: body.trim(),
        from: from.trim(),
        to: to.trim(),
        writtenAt: writtenAt || undefined,
        isSealed,
      };

      const saved = isEdit && letter ? await letterService.update(letter._id, payload) : await letterService.create(payload);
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
      size="lg"
      title={isEdit ? 'Edit this letter' : 'Write a love letter'}
      description="Words are the only thing we can keep forever without a camera."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-ink-300">
            <button
              type="button"
              role="switch"
              aria-checked={isSealed}
              onClick={() => setIsSealed((value) => !value)}
              className={`relative h-5 w-9 rounded-full transition ${isSealed ? 'bg-pink-500' : 'bg-blush-200'}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-panel-strong shadow transition-all ${
                  isSealed ? 'left-[1.15rem]' : 'left-0.5'
                }`}
              />
            </button>
            <Lock size={11} /> Seal it with a wax stamp
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="letter-form" className="btn-primary" disabled={saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
              {saving ? 'Saving...' : isEdit ? 'Save letter' : 'Keep this letter'}
            </button>
          </div>
        </div>
      }
    >
      <form id="letter-form" onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="field-label" htmlFor="letter-title">
            Title
          </label>
          <input
            id="letter-title"
            className="field"
            value={title}
            maxLength={140}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="For you, on a rainy Tuesday"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="field-label" htmlFor="letter-from">
              From
            </label>
            <input
              id="letter-from"
              className="field"
              value={from}
              maxLength={80}
              onChange={(event) => setFrom(event.target.value)}
              placeholder="Me"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="letter-to">
              To
            </label>
            <input
              id="letter-to"
              className="field"
              value={to}
              maxLength={80}
              onChange={(event) => setTo(event.target.value)}
              placeholder="My Love"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="letter-date">
              Written on
            </label>
            <input
              id="letter-date"
              type="date"
              className="field"
              value={writtenAt}
              onChange={(event) => setWrittenAt(event.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="letter-body">
            Your words
          </label>
          <textarea
            id="letter-body"
            className="field paper min-h-[220px] resize-y font-hand text-2xl leading-relaxed text-ink-500"
            value={body}
            maxLength={20000}
            onChange={(event) => setBody(event.target.value)}
            placeholder="My dearest..."
          />
          <p className="mt-1.5 flex items-center justify-between text-[11px] text-ink-200">
            <span className="inline-flex items-center gap-1">
              <Mail size={10} /> {body.trim().split(/\s+/).filter(Boolean).length} words of love
            </span>
            <span>{body.length} / 20000</span>
          </p>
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

export default LetterFormModal;
