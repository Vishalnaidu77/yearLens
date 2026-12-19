import { NavLink } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { STAGE_PATHS } from '../navigation.js';
import { STAGES } from './stages.js';

export function StageNav() {
  const { stage, workspace } = useWorkspace();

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
        const Icon = s.icon;
        return (
          <NavLink
            key={s.id}
            to={STAGE_PATHS[s.id]}
            end
            className={`stage-tab${isActive ? ' active' : ''}`}
            aria-current={isActive ? 'step' : undefined}
          >
            <Icon className="stage-icon" size={19} strokeWidth={1.8} aria-hidden="true" />
            <span>{s.label}</span>
            {st === 'done' && <span className="stage-dot done" title="Ready" aria-label="ready" />}
            {st === 'stale' && <span className="stage-dot" title="Update available" aria-label="needs refresh" />}
          </NavLink>
        );
      })}
    </nav>
  );
}
