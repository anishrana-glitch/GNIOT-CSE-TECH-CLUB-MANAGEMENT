import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[70] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-2 md:px-0"
    >
      {toasts.map((toast) => {
        const isWarn = toast.variant === 'warning';
        const isInfo = toast.variant === 'info';
        const color = isWarn
          ? 'var(--orange)'
          : isInfo
          ? 'var(--cyan)'
          : 'var(--emerald)';
        const Icon = isWarn ? AlertCircle : isInfo ? Info : CheckCircle2;

        return (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto anim-toast-enter flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-medium shadow-xl glass-panel"
            style={{
              borderColor: color,
              color: 'var(--text)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" style={{ color }} />
              <span className="truncate sm:whitespace-normal leading-snug">
                {toast.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-mute)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
