import { AlertTriangle } from 'lucide-react';
import Modal from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  tone?: 'danger' | 'default';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Keep it',
  loading = false,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      title={title}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`btn px-6 py-3 text-white shadow-soft transition hover:-translate-y-0.5 ${
              tone === 'danger'
                ? 'bg-gradient-to-r from-rose-400 to-rose-500 hover:shadow-lift'
                : 'bg-gradient-to-r from-pink-500 to-pink-600'
            }`}
          >
            {loading ? 'Working...' : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blush-100 text-blush-700">
          <AlertTriangle size={20} />
        </span>
        <p className="text-sm leading-relaxed text-ink-400">{description}</p>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
