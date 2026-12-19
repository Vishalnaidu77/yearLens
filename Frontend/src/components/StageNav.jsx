import { useWorkspace } from '../context/WorkspaceContext.jsx';

const STAGES = [
  { id: 'ingest', num: 1, label: 'Bring Your Year' },
  { id: 'insights', num: 2, label: 'Insights' },
  { id: 'chat', num: 3, label: 'Ask & Challenge' },
  { id: 'plan', num: 4, label: 'Year-Ahead Plan' },
  { id: 'story', num: 5, label: 'Shareable Story' },
];

export function StageNav() {
  const { stage, setStage, workspace } = useWorkspace();

  function statusFor(id) {
    if (!workspace) return null;
    if (id === 'ingest' && workspace.stats.evidenceCount > 0) return 'done';
    if (id === 'insights' && workspace.analysis) return workspace.analysisStale ? 'stale' : 'done';
    if (id === 'chat' && (workspace.chatHistory.length > 0 || workspace.revisions.length > 0)) return 'done';
    if (id === 'plan' && workspace.plan) return workspace.planStale ? 'stale' : 'done';
    if (id === 'story' && workspace.story) return workspace.storyStale ? 'stale' : 'done';
    return null;
  }

  return (
    <nav className="stage-nav no-print" aria-label="Reflection workflow stages">
      {STAGES.map((s) => {
        const isActive = stage === s.id;
        const st = statusFor(s.id);
        return (
          <button
            key={s.id}
            type="button"
            className={`stage-tab${isActive ? ' active' : ''}`}
            aria-current={isActive ? 'step' : undefined}
            onClick={() => setStage(s.id)}
          >
            <span className="stage-num" aria-hidden="true">
              {s.num}
            </span>
            <span>{s.label}</span>
            {st === 'done' && <span className="stage-dot done" title="Ready" aria-label="ready" />}
            {st === 'stale' && <span className="stage-dot" title="Update available" aria-label="needs refresh" />}
          </button>
        );
      })}
    </nav>
  );
}
