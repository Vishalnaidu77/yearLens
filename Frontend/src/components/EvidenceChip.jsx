import { Lock } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';

export function EvidenceChip({ id }) {
  const { openEvidence, evidenceById } = useWorkspace();
  const item = evidenceById.get(id);
  const isPrivate = Boolean(item?.isPrivate);

  return (
    <button
      type="button"
      className={`evidence-chip${isPrivate ? ' private' : ''}`}
      onClick={() => openEvidence(id)}
      aria-label={`Inspect evidence ${id}${isPrivate ? ' (marked private)' : ''}`}
      title={item ? `${item.sourceName} (${item.date || item.month || 'undated'})` : id}
    >
      {isPrivate && <Lock size={11} aria-hidden="true" style={{ marginRight: 3, verticalAlign: '-1px' }} />}
      {id}
    </button>
  );
}
