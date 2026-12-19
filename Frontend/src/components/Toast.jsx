import { X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';

export function ToastContainer() {
  const { toasts, dismissToast } = useWorkspace();
  if (!toasts.length) return null;

  return (
    <div className="toast-container no-print" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            style={{ background: 'transparent', border: 'none', color: 'inherit', padding: 2 }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
