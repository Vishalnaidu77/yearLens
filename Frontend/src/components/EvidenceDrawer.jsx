import { Calendar, FileText, Lock, Unlock, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useFocusTrap } from '../hooks/useFocusTrap.js';

export function EvidenceDrawer() {
  const { drawerEvidenceId, closeEvidence, evidenceById, workspace, setWorkspace, notify } = useWorkspace();
  const isOpen = Boolean(drawerEvidenceId);
  const drawerRef = useFocusTrap(isOpen, closeEvidence);

  if (!isOpen) return null;
  const item = evidenceById.get(drawerEvidenceId);

  async function togglePrivacy() {
    if (!workspace || !item) return;
    try {
      const updated = await api.toggleEvidencePrivacy(workspace.id, item.id, !item.isPrivate);
      setWorkspace(updated);
      notify(
        !item.isPrivate ? `${item.id} marked private (excluded from shareable story).` : `${item.id} marked shareable.`,
        'success'
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div
      className="overlay no-print"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeEvidence();
      }}
    >
      <aside
        ref={drawerRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="evidence-drawer-title"
        tabIndex={-1}
      >
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <div>
            <p className="section-eyebrow">Evidence Inspector</p>
            <h2 id="evidence-drawer-title" style={{ fontFamily: 'var(--font-mono)', fontSize: '1.15rem' }}>
              {drawerEvidenceId}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={closeEvidence} aria-label="Close evidence inspector">
            <X size={16} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {!item ? (
          <p style={{ color: 'var(--ink-secondary)' }}>This evidence record is no longer in the workspace.</p>
        ) : (
          <div className="stack">
            <div className="row">
              <span className="badge badge-moderate">
                <FileText size={12} aria-hidden="true" />
                <span>{item.sourceName}</span>
              </span>
              <span className="badge" style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                <Calendar size={12} aria-hidden="true" />
                <span>{item.date || item.month || 'Undated'}</span>
              </span>
              {item.isPrivate && (
                <span className="badge badge-private">
                  <Lock size={12} aria-hidden="true" />
                  <span>Private</span>
                </span>
              )}
            </div>

            <div className="card-muted">
              <p style={{ whiteSpace: 'pre-wrap', fontSize: '0.94rem' }}>{item.text}</p>
            </div>

            {(item.tags || []).length > 0 && (
              <div className="row">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="badge"
                    style={{ background: 'var(--bg-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <button
              type="button"
              className={`btn ${item.isPrivate ? 'btn-secondary' : 'btn-danger-soft'}`}
              onClick={togglePrivacy}
            >
              {item.isPrivate ? <Unlock size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
              <span>{item.isPrivate ? 'Mark as Shareable' : 'Mark as Private (Exclude from Story)'}</span>
            </button>

            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Privacy changes propagate automatically to your shareable year-in-review story audit.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
