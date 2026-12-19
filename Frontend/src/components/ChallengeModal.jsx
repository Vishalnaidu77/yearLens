import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { api } from '../api/client.js';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import { ConfidenceBadge } from './ConfidenceBadge.jsx';

export function ChallengeModal() {
  const { challengeTarget, setChallengeTarget, workspace, setWorkspace, notify } = useWorkspace();
  const [challengeText, setChallengeText] = useState('');
  const [preferredAction, setPreferredAction] = useState('reshape');
  const [submitting, setSubmitting] = useState(false);

  const isOpen = Boolean(challengeTarget);
  const close = () => {
    setChallengeTarget(null);
    setChallengeText('');
  };
  const modalRef = useFocusTrap(isOpen, close);

  if (!isOpen || !challengeTarget) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (challengeText.trim().length < 3 || !workspace) return;
    setSubmitting(true);
    try {
      const res = await api.challengeInsight(workspace.id, challengeTarget.id, {
        challenge: challengeText.trim(),
        preferredAction,
      });
      setWorkspace(res.workspace);
      notify(`Insight ${res.insight.status}. Revision logged and downstream sync flagged.`, 'success');
      close();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="overlay centered no-print"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-modal-title"
        tabIndex={-1}
      >
        <div className="row-between" style={{ marginBottom: '0.75rem' }}>
          <div>
            <p className="section-eyebrow">Challenge or Reshape Conclusion</p>
            <h2 id="challenge-modal-title" style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
              {challengeTarget.title}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={close} aria-label="Close challenge modal">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="card-muted stack-sm" style={{ marginBottom: '1rem' }}>
          <div className="row">
            <ConfidenceBadge level={challengeTarget.confidence} />
            <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
              {challengeTarget.id}
            </span>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{challengeTarget.claim}</p>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <label htmlFor="challenge-input">What context is missing, or how would you reshape this?</label>
            <textarea
              id="challenge-input"
              className="textarea"
              placeholder='e.g. "I stopped journaling in August because I was resting offline with family — not because anything was wrong."'
              value={challengeText}
              onChange={(e) => setChallengeText(e.target.value)}
              required
              minLength={3}
            />
          </div>

          <div className="field">
            <label htmlFor="challenge-action">Desired outcome</label>
            <select
              id="challenge-action"
              className="select"
              value={preferredAction}
              onChange={(e) => setPreferredAction(e.target.value)}
            >
              <option value="reshape">Reshape this insight with my context</option>
              <option value="dispute">Mark as disputed (keep tension visible)</option>
              <option value="dismiss">Dismiss this conclusion completely</option>
            </select>
          </div>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting || challengeText.trim().length < 3}>
              {submitting ? <span className="spinner" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
              <span>{submitting ? 'Re-evaluating…' : 'Submit Challenge'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
