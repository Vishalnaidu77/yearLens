import { lazy, Suspense } from 'react';
import { AlertTriangle, CheckCircle2, LockKeyhole, LogIn, LogOut, PanelTop, User } from 'lucide-react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthModal } from './components/AuthModal.jsx';
import { BrandMark } from './components/BrandMark.jsx';
import { ChallengeModal } from './components/ChallengeModal.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { EvidenceDrawer } from './components/EvidenceDrawer.jsx';
import { StageNav } from './components/StageNav.jsx';
import { STAGES } from './components/stages.js';
import { ToastContainer } from './components/Toast.jsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.jsx';
import { STAGE_PATHS } from './navigation.js';
import { LandingView } from './features/landing/LandingView.jsx';

// Route-level code splitting keeps the initial landing bundle lean
const AuthPage = lazy(() => import('./features/auth/AuthPage.jsx').then((m) => ({ default: m.AuthPage })));
const IngestView = lazy(() => import('./features/ingest/IngestView.jsx').then((m) => ({ default: m.IngestView })));
const InsightsView = lazy(() => import('./features/insights/InsightsView.jsx').then((m) => ({ default: m.InsightsView })));
const ChatView = lazy(() => import('./features/chat/ChatView.jsx').then((m) => ({ default: m.ChatView })));
const PlanView = lazy(() => import('./features/plan/PlanView.jsx').then((m) => ({ default: m.PlanView })));
const StoryView = lazy(() => import('./features/story/StoryView.jsx').then((m) => ({ default: m.StoryView })));

function RouteFallback() {
  return (
    <div className="card" role="status" aria-live="polite">
      <p className="row">
        <span className="spinner" aria-hidden="true" />
        <span>Loading view…</span>
      </p>
    </div>
  );
}

function AuthGate() {
  return (
    <section className="card stack" style={{ maxWidth: 560, margin: '2rem auto', alignItems: 'flex-start' }}>
      <div className="badge badge-strong">
        <LockKeyhole size={13} aria-hidden="true" />
        <span>Protected Workspace</span>
      </div>
      <h1 className="section-title">Sign in to use YearLens</h1>
      <p className="section-lead">
        All year-in-review uploads, AI analysis, Q&amp;A, plans, and shareable stories are private to your account.
        Sign in or create a free account to start reflecting securely.
      </p>
      <div className="row">
        <Link className="btn btn-primary" to="/login" style={{ textDecoration: 'none' }}>
          <LogIn size={15} aria-hidden="true" />
          <span>Sign In</span>
        </Link>
        <Link className="btn btn-secondary" to="/register" style={{ textDecoration: 'none' }}>
          <span>Create Account</span>
        </Link>
      </div>
    </section>
  );
}

function WorkspaceShell() {
  const { health, user, authReady, openAuth, logout, workspace, stage } = useWorkspace();
  const currentStage = STAGES.find((item) => item.id === stage);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="workspace-rail no-print" aria-label="Workspace navigation sidebar">
        <Link className="brand" to="/" aria-label="YearLens home">
          <div className="brand-mark"><BrandMark /></div>
          <div>
            <div className="brand-title">YearLens</div>
            <div className="brand-sub">Year-in-review analyst</div>
          </div>
        </Link>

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
            {user ? (
              <div className="row" style={{ gap: '0.4rem' }}>
                <span className="ai-pill ok" title={user.email}>
                  <User size={14} aria-hidden="true" />
                  <span>{user.name}</span>
                </span>
                <button type="button" className="btn btn-sm" onClick={logout} aria-label="Sign out">
                  <LogOut size={14} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAuth('login')}>
                <LogIn size={14} aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        <main id="main-content" className="main-content" tabIndex={-1}>
          <div className="container">
            {!authReady ? (
              <div className="card" role="status" aria-live="polite">
                <p className="row">
                  <span className="spinner" aria-hidden="true" />
                  <span>Checking session…</span>
                </p>
              </div>
            ) : !user ? (
              <AuthGate />
            ) : (
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path={STAGE_PATHS.ingest} element={<IngestView />} />
                  <Route path={STAGE_PATHS.insights} element={<InsightsView />} />
                  <Route path={STAGE_PATHS.chat} element={<ChatView />} />
                  <Route path={STAGE_PATHS.plan} element={<PlanView />} />
                  <Route path={STAGE_PATHS.story} element={<StoryView />} />
                  <Route path="*" element={<Navigate to={STAGE_PATHS.ingest} replace />} />
                </Routes>
              </Suspense>
            )}
          </div>
        </main>

        <footer className="site-footer no-print">
          <span>YearLens · Year-in-review workspace</span>
          <span>Private items are excluded from shared stories</span>
        </footer>
      </div>

      <EvidenceDrawer />
      <ChallengeModal />
      <AuthModal />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <Suspense fallback={<main className="container main-content"><RouteFallback /></main>}>
          <Routes>
            <Route path="/" element={<LandingView />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="*" element={<WorkspaceShell />} />
          </Routes>
        </Suspense>
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
