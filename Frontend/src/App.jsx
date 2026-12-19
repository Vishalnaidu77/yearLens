import { AlertTriangle, CheckCircle2, LockKeyhole, PanelTop } from 'lucide-react';
import { ChallengeModal } from './components/ChallengeModal.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { EvidenceDrawer } from './components/EvidenceDrawer.jsx';
import { StageNav } from './components/StageNav.jsx';
import { STAGES } from './components/stages.js';
import { ToastContainer } from './components/Toast.jsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.jsx';
import { ChatView } from './features/chat/ChatView.jsx';
import { IngestView } from './features/ingest/IngestView.jsx';
import { InsightsView } from './features/insights/InsightsView.jsx';
import { PlanView } from './features/plan/PlanView.jsx';
import { StoryView } from './features/story/StoryView.jsx';

function BrandMark() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="13" stroke="currentColor" strokeWidth="1.7" />
      <ellipse cx="20" cy="20" rx="7" ry="13" transform="rotate(42 20 20)" stroke="currentColor" strokeWidth="1.7" />
      <path d="M10 28L30 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="20" cy="20" r="2.4" fill="currentColor" />
    </svg>
  );
}

function WorkspaceShell() {
  const { health, workspace, stage } = useWorkspace();
  const currentStage = STAGES.find((item) => item.id === stage);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="workspace-rail no-print">
        <div className="brand">
          <div className="brand-mark"><BrandMark /></div>
          <div>
            <div className="brand-title">YearLens</div>
            <div className="brand-sub">Year-in-review analyst</div>
          </div>
        </div>

        <div className="rail-navigation">
          <p className="rail-label">Reflection workflow</p>
          <StageNav />
        </div>

        <div className="rail-privacy">
          <div className="rail-privacy-icon"><LockKeyhole size={16} aria-hidden="true" /></div>
          <div>
            <strong>Privacy controls</strong>
            <p>Private entries stay out of your shared story.</p>
          </div>
        </div>
      </aside>

      <div className="workspace-body">
        <header className="workspace-header no-print">
          <div className="breadcrumb">
            <PanelTop size={16} aria-hidden="true" />
            <span>Workspace</span>
            <span className="breadcrumb-divider" aria-hidden="true">/</span>
            <strong>{currentStage?.label}</strong>
          </div>
          <div className="header-meta">
            {workspace && <span className="workspace-name">{workspace.title}</span>}
            {health ? (
              <span className={`ai-pill ${health.aiConfigured ? 'ok' : 'warn'}`}>
                {health.aiConfigured ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
                <span>{health.aiConfigured ? `OpenRouter · ${health.model.split('/').pop()}` : 'AI key needed'}</span>
              </span>
            ) : (
              <span className="ai-pill warn"><AlertTriangle size={14} aria-hidden="true" /> Backend offline</span>
            )}
          </div>
        </header>

        <main id="main-content" className="main-content">
          <div className="container">
            {stage === 'ingest' && <IngestView />}
            {stage === 'insights' && <InsightsView />}
            {stage === 'chat' && <ChatView />}
            {stage === 'plan' && <PlanView />}
            {stage === 'story' && <StoryView />}
          </div>
        </main>

        <footer className="site-footer no-print">
          <span>YearLens · Year-in-review workspace</span>
          <span>Private items are excluded from shared stories</span>
        </footer>
      </div>

      <EvidenceDrawer />
      <ChallengeModal />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <WorkspaceShell />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
