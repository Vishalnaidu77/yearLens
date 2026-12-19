import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, getAuthToken, setAuthToken } from '../api/client.js';
import { STAGE_PATHS, stageFromPath } from '../navigation.js';

const WorkspaceContext = createContext(null);

/**
 * Provides synced workspace state, JWT auth state, active stage navigation,
 * evidence drawer, challenge modal, and accessible toast notifications.
 */
export function WorkspaceProvider({ children }) {
  const [health, setHealth] = useState(null);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [workspace, setWorkspace] = useState(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const stage = stageFromPath(pathname);
  const setStage = useCallback((nextStage) => {
    const path = STAGE_PATHS[nextStage];
    if (path) navigate(path);
  }, [navigate]);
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
        const storedToken = getAuthToken();
        const healthPromise = api.health().catch(() => null);

        if (!storedToken) {
          const h = await healthPromise;
          if (!active) return;
          setHealth(h);
          setUser(null);
          setWorkspace(null);
          setAuthReady(true);
          return;
        }

        const [h, currentUser] = await Promise.all([
          healthPromise,
          api
            .me()
            .then((r) => r.user)
            .catch(() => {
              setAuthToken('');
              return null;
            }),
        ]);

        if (!active) return;
        setHealth(h);
        setUser(currentUser);

        if (currentUser) {
          const ws = await api.createWorkspace({ mode: 'personal' });
          if (!active) return;
          setWorkspace(ws);
        } else {
          setWorkspace(null);
        }
      } catch (err) {
        if (!active) return;
        notify(err.message || 'Could not reach YearLens Backend. Start Backend server.', 'error');
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [notify]);

  const openAuth = useCallback((mode = 'login') => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  const closeAuth = useCallback(() => {
    setAuthOpen(false);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const res = await api.login(credentials);
      setAuthToken(res.token);
      setUser(res.user);
      const ws = await api.createWorkspace({ mode: workspace?.mode || 'personal' });
      setWorkspace(ws);
      notify(`Welcome back, ${res.user.name}!`, 'success');
      return res.user;
    },
    [workspace?.mode, notify]
  );

  const register = useCallback(
    async (payload) => {
      const res = await api.register(payload);
      setAuthToken(res.token);
      setUser(res.user);
      const ws = await api.createWorkspace({ mode: workspace?.mode || 'personal' });
      setWorkspace(ws);
      notify(`Account created — welcome, ${res.user.name}!`, 'success');
      return res.user;
    },
    [workspace?.mode, notify]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // stateless logout; clear local token regardless
    }
    setAuthToken('');
    setUser(null);
    setWorkspace(null);
    setDrawerEvidenceId(null);
    setChallengeTarget(null);
    setFocusInsightForChat(null);
    notify('Signed out.', 'info');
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
  }, [setStage]);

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

  const value = useMemo(
    () => ({
      health,
      user,
      authReady,
      authOpen,
      authMode,
      setAuthMode,
      openAuth,
      closeAuth,
      login,
      register,
      logout,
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
    }),
    [
      health,
      user,
      authReady,
      authOpen,
      authMode,
      openAuth,
      closeAuth,
      login,
      register,
      logout,
      workspace,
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
      focusInsightForChat,
      askAboutInsight,
      toasts,
      notify,
      dismissToast,
      bootstrap,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
