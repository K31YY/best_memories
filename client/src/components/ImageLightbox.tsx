import { useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Heart, MapPin, X } from 'lucide-react';
import type { Photo, StoredImage } from '../types';
import { formatDate } from '../utils/date';

export interface LightboxItem {
  photo: Photo;
  image: StoredImage;
}

interface ImageLightboxProps {
  items: LightboxItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}

export function ImageLightbox({ items, index, onClose, onIndexChange }: ImageLightboxProps) {
  const prefersReduced = useReducedMotion();
  const current = items[index];

  const goNext = useCallback(() => {
    if (!items.length) return;
    onIndexChange((index + 1) % items.length);
  }, [index, items.length, onIndexChange]);

  const goPrev = useCallback(() => {
    if (!items.length) return;
    onIndexChange((index - 1 + items.length) % items.length);
  }, [index, items.length, onIndexChange]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrev();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [goNext, goPrev, onClose]);

  if (!current || typeof document === 'undefined') return null;

  const { photo, image } = current;

  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[90] flex flex-col bg-black/90 backdrop-blur-xl"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Photo viewer: ${photo.title}`}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 text-white/70">
            <Heart size={14} className="text-blush-400" fill="currentColor" strokeWidth={0} />
            <span className="hidden text-xs uppercase tracking-[0.3em] sm:inline">Our memories</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/85">
              {index + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Close viewer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* On phones the caption sits below the photo, so the whole column scrolls
            instead of squeezing the image into a sliver. */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-4 sm:flex-row sm:gap-4 sm:overflow-visible sm:px-6 sm:pb-6">
          <div className="relative flex min-h-[42vh] min-w-0 flex-1 items-center justify-center overflow-hidden rounded-3xl bg-black/30 sm:min-h-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={`${photo._id}-${image.publicId}`}
                src={image.url}
                alt={photo.title}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="max-h-full max-w-full object-contain"
              />
            </AnimatePresence>

            <button
              type="button"
              onClick={goPrev}
              className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/25 sm:left-4"
              aria-label="Previous photo"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition hover:bg-white/25 sm:right-4"
              aria-label="Next photo"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <motion.aside
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="w-full shrink-0 rounded-3xl border border-white/15 bg-white/10 p-4 text-white backdrop-blur-xl sm:max-w-xs sm:p-5"
          >
            <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-pink-300">{photo.category}</p>
            <h3 className="mt-2 font-display text-2xl leading-snug text-white">{photo.title}</h3>
            <div className="mt-3 space-y-1.5 text-xs text-white/75">
              <p>{formatDate(photo.takenAt, { withWeekday: true })}</p>
              {photo.location ? (
                <p className="flex items-center gap-1.5">
                  <MapPin size={12} /> {photo.location}
                </p>
              ) : null}
              {photo.favorite ? (
                <p className="flex items-center gap-1.5 text-pink-300">
                  <Heart size={12} fill="currentColor" strokeWidth={0} /> a favourite of ours
                </p>
              ) : null}
            </div>
            {photo.description ? (
              <p className="mt-4 max-h-40 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-white/85 sm:max-h-48">
                {photo.description}
              </p>
            ) : null}
            {photo.images.length > 1 ? (
              <p className="mt-4 text-[11px] uppercase tracking-[0.2em] text-white/50">
                {photo.images.length} photos in this memory
              </p>
            ) : null}
          </motion.aside>
        </div>

        {items.length > 1 ? (
          <div className="hidden border-t border-white/10 px-4 py-3 sm:block">
            <div className="mx-auto flex max-w-4xl items-center gap-2 overflow-x-auto pb-1">
              {items.map((item, itemIndex) => (
                <button
                  key={`${item.photo._id}-${item.image.publicId}`}
                  type="button"
                  onClick={() => onIndexChange(itemIndex)}
                  className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    itemIndex === index ? 'border-blush-300 opacity-100' : 'border-transparent opacity-50 hover:opacity-80'
                  }`}
                  aria-label={`View ${item.photo.title}`}
                >
                  <img
                    src={item.image.thumbUrl || item.image.url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}

export default ImageLightbox;
