import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const WorkspaceContext = createContext(null);

/**
 * Provides synced workspace state, active stage navigation, evidence drawer,
 * challenge modal, and accessible toast notifications across all 5 stages.
 */
export function WorkspaceProvider({ children }) {
  const [health, setHealth] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [stage, setStage] = useState('ingest');
  const [loadingMap, setLoadingMap] = useState({});
  const [drawerEvidenceId, setDrawerEvidenceId] = useState(null);
  const [challengeTarget, setChallengeTarget] = useState(null);
  const [focusInsightForChat, setFocusInsightForChat] = useState(null);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, tone = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setBusy = useCallback((key, value) => {
    setLoadingMap((prev) => ({ ...prev, [key]: value }));
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const [h, ws] = await Promise.all([
        api.health().catch(() => null),
        api.createWorkspace({ mode: 'personal' }),
      ]);
      setHealth(h);
      setWorkspace(ws);
    } catch (err) {
      notify(err.message || 'Could not reach YearLens Backend. Start Backend on port 3001.', 'error');
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [h, ws] = await Promise.all([
          api.health().catch(() => null),
          api.createWorkspace({ mode: 'personal' }),
        ]);
        if (!active) return;
        setHealth(h);
        setWorkspace(ws);
      } catch (err) {
        if (!active) return;
        notify(err.message || 'Could not reach YearLens Backend. Start Backend on port 3001.', 'error');
      }
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  const evidenceById = useMemo(() => {
    const map = new Map();
    for (const item of workspace?.evidence || []) {
      map.set(item.id, item);
    }
    return map;
  }, [workspace]);

  const openEvidence = useCallback((evId) => {
    setDrawerEvidenceId(evId);
  }, []);

  const closeEvidence = useCallback(() => {
    setDrawerEvidenceId(null);
  }, []);

  const askAboutInsight = useCallback((insight) => {
    setFocusInsightForChat(insight);
    setStage('chat');
  }, []);

  /**
   * Transparently recovers from Render server restarts/sleep by creating a fresh
   * workspace and retrying the operation once if the old workspace ID is gone.
   */
  const withWorkspaceRecovery = useCallback(
    async (operation) => {
      const currentId = workspace?.id;
      try {
        if (!currentId) throw Object.assign(new Error('Missing workspace'), { code: 'WORKSPACE_NOT_FOUND' });
        return await operation(currentId);
      } catch (err) {
        const isMissingWorkspace =
          err?.code === 'WORKSPACE_NOT_FOUND' ||
          (err?.status === 404 && /workspace.*not found/i.test(String(err?.message || '')));
        if (!isMissingWorkspace) throw err;

        const fresh = await api.createWorkspace({ mode: workspace?.mode || 'personal' });
        setWorkspace(fresh);
        notify('Session refreshed after server restart — retrying your action…', 'info');
        return operation(fresh.id);
      }
    },
    [workspace?.id, workspace?.mode, notify]
  );

  const value = {
    health,
    workspace,
    setWorkspace,
    withWorkspaceRecovery,
    stage,
    setStage,
    loadingMap,
    setBusy,
    evidenceById,
    drawerEvidenceId,
    openEvidence,
    closeEvidence,
    challengeTarget,
    setChallengeTarget,
    focusInsightForChat,
    setFocusInsightForChat,
    askAboutInsight,
    toasts,
    notify,
    dismissToast,
    bootstrap,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
