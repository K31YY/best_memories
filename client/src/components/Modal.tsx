import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
} as const;

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof SIZES;
  hideHeader?: boolean;
  bodyClassName?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  hideHeader = false,
  bodyClassName = '',
}: ModalProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-scrim backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            aria-hidden
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : 'Dialog'}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            className={`relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-4xl border border-edge bg-cream-50/95 shadow-lift backdrop-blur-2xl sm:rounded-4xl ${SIZES[size]}`}
          >
            {!hideHeader ? (
              <div className="flex items-start justify-between gap-4 border-b border-blush-200/60 bg-panel px-6 py-5">
                <div className="min-w-0">
                  {title ? <h3 className="truncate text-xl leading-tight">{title}</h3> : null}
                  {description ? <p className="mt-1 text-xs leading-relaxed text-ink-300">{description}</p> : null}
                </div>
                <button type="button" onClick={onClose} className="btn-icon shrink-0" aria-label="Close dialog">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="btn-icon absolute right-4 top-4 z-20"
                aria-label="Close dialog"
              >
                <X size={16} />
              </button>
            )}

            <div className={`min-h-0 flex-1 overflow-y-auto px-6 py-6 ${bodyClassName}`}>{children}</div>

            {footer ? (
              <div className="border-t border-blush-200/60 bg-panel px-6 py-4 backdrop-blur">{footer}</div>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

export default Modal;
