import { motion, useReducedMotion } from 'framer-motion';
import { Heart, MapPin, Pencil, Trash2 } from 'lucide-react';
import type { Photo } from '../types';
import { formatDate } from '../utils/date';

interface PhotoCardProps {
  photo: Photo;
  onOpen: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  eager?: boolean;
}

export function PhotoCard({ photo, onOpen, onEdit, onDelete, eager = false }: PhotoCardProps) {
  const prefersReduced = useReducedMotion();
  const cover = photo.images[0];
  const ratio = cover?.width && cover?.height ? cover.width / cover.height : 4 / 5;

  return (
    <motion.article
      layout
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="group relative overflow-hidden rounded-[26px] border border-edge bg-panel p-2 shadow-soft transition duration-500 hover:shadow-lift"
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block w-full overflow-hidden rounded-[20px] text-left"
        aria-label={`Open memory: ${photo.title}`}
        style={{ aspectRatio: String(Math.min(Math.max(ratio, 0.62), 1.6)) }}
      >
        <img
          src={cover?.thumbUrl || cover?.url}
          alt={photo.title}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.07]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent opacity-80 transition group-hover:opacity-95" />

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full bg-panel-strong px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-500 backdrop-blur">
            {photo.category}
          </span>
          {photo.images.length > 1 ? (
            <span className="rounded-full bg-black/45 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
              {photo.images.length} photos
            </span>
          ) : null}
        </div>

        {photo.favorite ? (
          <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-panel-strong text-blush-600 backdrop-blur">
            <Heart size={13} fill="currentColor" strokeWidth={0} />
          </span>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="line-clamp-2 font-display text-[17px] leading-snug text-white drop-shadow-sm">{photo.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/85">
            <span>{formatDate(photo.takenAt)}</span>
            {photo.location ? (
              <span className="inline-flex items-center gap-1">
                <MapPin size={10} /> {photo.location}
              </span>
            ) : null}
          </div>
          {photo.description ? (
            <p className="mt-2 max-h-0 overflow-hidden text-[11px] leading-relaxed text-white/80 opacity-0 transition-all duration-500 group-hover:max-h-16 group-hover:opacity-100">
              {photo.description}
            </p>
          ) : null}
        </div>
      </button>

      {onEdit || onDelete ? (
        /* Touch screens never hover — the controls must stay visible below sm. */
        <div className="absolute right-4 top-11 flex flex-col gap-1.5 opacity-100 transition duration-300 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
          {onEdit ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-panel-strong text-ink-400 shadow-soft backdrop-blur transition hover:text-ink-600 sm:h-8 sm:w-8"
              aria-label={`Edit ${photo.title}`}
            >
              <Pencil size={13} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-panel-strong text-blush-700 shadow-soft backdrop-blur transition hover:bg-blush-100 sm:h-8 sm:w-8"
              aria-label={`Delete ${photo.title}`}
            >
              <Trash2 size={13} />
            </button>
          ) : null}
        </div>
      ) : null}
    </motion.article>
  );
}

export default PhotoCard;
