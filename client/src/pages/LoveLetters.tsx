import { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, Plus, Search, X } from 'lucide-react';
import EnvelopeCard, { EnvelopeOpening } from '../components/EnvelopeCard';
import LetterFormModal from '../components/LetterFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import { EmptyState } from '../components/SectionHeading';
import { HeartLoader } from '../components/HeartLoader';
import { Reveal } from '../components/PageTransition';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { letterService } from '../services/contentService';
import type { Letter } from '../types';

export function LoveLetters() {
  const { settings, isAuthenticated } = useAuth();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [items, setItems] = useState<Letter[]>([]);
  const [loading, setLoading] = useState(true);

  const [reading, setReading] = useState<Letter | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Letter | null>(null);
  const [deleting, setDeleting] = useState<Letter | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    document.title = 'Love Letters · Our Love Story';
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (search: string) => {
      setLoading(true);
      try {
        setItems(await letterService.list(search || undefined));
      } catch (error) {
        toast.error('Could not open our letters', getErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void load(debouncedQuery);
  }, [load, debouncedQuery]);

  const totalWords = useMemo(
    () => items.reduce((sum, letter) => sum + letter.body.trim().split(/\s+/).filter(Boolean).length, 0),
    [items]
  );

  const openWriter = (letter: Letter | null) => {
    setReading(null);
    setEditing(letter);
    setFormOpen(true);
  };

  const handleSaved = (letter: Letter, mode: 'create' | 'update') => {
    setFormOpen(false);
    setEditing(null);
    toast.success(
      mode === 'create' ? 'The letter is kept' : 'Letter updated',
      mode === 'create' ? 'Sealed and saved, waiting for the right moment.' : 'Your words are safe with us.'
    );
    if (mode === 'update') setReading(letter);
    void load(debouncedQuery);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await letterService.remove(deleting._id);
      setItems((current) => current.filter((letter) => letter._id !== deleting._id));
      if (reading?._id === deleting._id) setReading(null);
      toast.success('Letter removed', 'Some words are only meant to be felt once.');
      setDeleting(null);
    } catch (error) {
      toast.error('Could not remove that letter', getErrorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  const defaultFrom = settings?.yourName || 'Me';
  const defaultTo = settings?.partnerName || 'My Love';

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-6 sm:px-6">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Mail size={12} /> words we keep forever
          </p>
          <h1 className="mt-3 text-3xl leading-tight sm:text-[2.6rem]">Our love letters</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-300">
            Some feelings deserve more than a text message. Write them here, seal them with a wax stamp, and open
            them again on a day you need them most.
          </p>
          {items.length ? (
            <p className="mt-3 text-[11px] uppercase tracking-[0.22em] text-ink-200">
              {items.length} {items.length === 1 ? 'letter' : 'letters'} ·{' '}
              {totalWords.toLocaleString('en-US')} words of love
            </p>
          ) : null}
        </div>

        {isAuthenticated ? (
          <button type="button" className="btn-primary shrink-0" onClick={() => openWriter(null)}>
            <Plus size={16} /> Write a letter
          </button>
        ) : null}
      </header>

      <div className="surface mt-8 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-200" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for a letter, a phrase, a feeling..."
            className="field pl-11"
            aria-label="Search letters"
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
        <p className="hidden shrink-0 items-center gap-1.5 text-[11px] text-ink-200 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-blush-400" />
          {defaultFrom} → {defaultTo}
        </p>
      </div>

      <div className="mt-8">
        {loading ? (
          <HeartLoader fullscreen label="Unfolding our letters" />
        ) : items.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((letter, index) => (
              <Reveal key={letter._id} delay={Math.min(index, 5) * 0.05}>
                <EnvelopeCard letter={letter} onOpen={() => setReading(letter)} />
              </Reveal>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Mail size={26} />}
            title={debouncedQuery ? 'No letter carries those words' : 'The first letter is waiting'}
            description={
              debouncedQuery
                ? 'Try a different word — or write a brand new letter instead.'
                : `Write something only ${defaultTo} would understand. It will be safe here, forever.`
            }
            action={
              debouncedQuery ? (
                <button type="button" className="btn-secondary" onClick={() => setQuery('')}>
                  Clear search
                </button>
              ) : isAuthenticated ? (
                <button type="button" className="btn-primary" onClick={() => openWriter(null)}>
                  <Plus size={15} /> Write the first letter
                </button>
              ) : null
            }
          />
        )}
      </div>

      {reading ? (
        <Modal
          open
          size="lg"
          hideHeader
          bodyClassName="p-4 sm:p-6"
          onClose={() => setReading(null)}
        >
          <EnvelopeOpening
            letter={reading}
            onClose={() => setReading(null)}
            onEdit={isAuthenticated ? () => openWriter(reading) : undefined}
            onDelete={
              isAuthenticated
                ? () => {
                    setDeleting(reading);
                    setReading(null);
                  }
                : undefined
            }
          />
        </Modal>
      ) : null}

      <LetterFormModal
        open={formOpen}
        letter={editing}
        defaults={{ from: defaultFrom, to: defaultTo }}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Let this letter go?"
        description={`"${deleting?.title ?? ''}" will be removed forever. Some words can never be rewritten the same way.`}
        confirmLabel="Remove letter"
        loading={deleteBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

export default LoveLetters;
