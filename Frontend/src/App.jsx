import { AlertTriangle, CheckCircle2, Compass } from 'lucide-react';
import { ChallengeModal } from './components/ChallengeModal.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { EvidenceDrawer } from './components/EvidenceDrawer.jsx';
import { StageNav } from './components/StageNav.jsx';
import { ToastContainer } from './components/Toast.jsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.jsx';
import { ChatView } from './features/chat/ChatView.jsx';
import { IngestView } from './features/ingest/IngestView.jsx';
import { InsightsView } from './features/insights/InsightsView.jsx';
import { PlanView } from './features/plan/PlanView.jsx';
import { StoryView } from './features/story/StoryView.jsx';

function WorkspaceShell() {
  const { health, workspace, stage } = useWorkspace();

  return (
    <div className="app-shell">
      <header className="site-header no-print">
        <div className="container">
          <div className="header-top">
            <div className="brand">
              <div className="brand-mark" aria-hidden="true">
                <Compass size={20} />
              </div>
              <div>
                <div className="brand-title">YearLens</div>
                <div className="brand-sub">Honest, evidence-backed year-in-review analyst</div>
              </div>
            </div>

            <div className="header-meta">
              {workspace && (
                <span className="ai-pill">
                  <span>{workspace.title}</span>
                </span>
              )}
              {health ? (
                <span className={`ai-pill ${health.aiConfigured ? 'ok' : 'warn'}`}>
                  {health.aiConfigured ? (
                    <>
                      <CheckCircle2 size={13} aria-hidden="true" />
                      <span>OpenRouter · {health.model.split('/').pop()}</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={13} aria-hidden="true" />
                      <span>API Key Needed in Backend/.env</span>
                    </>
                  )}
                </span>
              ) : (
                <span className="ai-pill warn">Backend offline</span>
              )}
            </div>
          </div>
          <StageNav />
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
        <div className="container row-between">
          <span>YearLens · React + Plain JS · LangChain + OpenRouter</span>
          <span>API keys remain server-side · Private items excluded from shared stories</span>
        </div>
      </footer>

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
