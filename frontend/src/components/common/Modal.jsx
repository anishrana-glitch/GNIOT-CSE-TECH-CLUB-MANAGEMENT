import { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, tag, maxWidth = 'max-w-lg', children }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(5, 7, 15, 0.72)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border p-6 anim-modal-enter`}
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.65)',
        }}
      >
        <div
          className="flex items-start justify-between gap-4 pb-4 mb-5 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            {tag && (
              <div
                className="font-mono text-[11px] font-semibold tracking-widest uppercase mb-1"
                style={{ color: 'var(--cyan)' }}
              >
                {tag}
              </div>
            )}
            <h2 className="text-xl font-bold tracking-tight" style={{ color: 'var(--text)' }}>
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg border transition hover:scale-105"
            style={{
              borderColor: 'var(--border)',
              color: 'var(--text-mute)',
              background: 'var(--surface-alt)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
