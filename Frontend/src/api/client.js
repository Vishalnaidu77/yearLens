const PRODUCTION_API_ORIGIN = 'https://yearlens.onrender.com';
const rawApiOrigin = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? PRODUCTION_API_ORIGIN : '')
)
  .trim()
  .replace(/\/+$/, '');

const API_BASE = rawApiOrigin
  ? rawApiOrigin.endsWith('/api')
    ? rawApiOrigin
    : `${rawApiOrigin}/api`
  : '/api';

const TOKEN_STORAGE_KEY = 'yearlens_jwt';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage restrictions
  }
}

function authHeader() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseError(res) {
  try {
    const body = await res.json();
    const err = new Error(body.error || `Request failed (${res.status})`);
    err.code = body.code;
    err.status = res.status;
    return err;
  } catch {
    return new Error(`Request failed (${res.status})`);
  }
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeader(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw await parseError(res);
  return res.json();
}

export const api = {
  health() {
    return request('/health');
  },
  register(payload) {
    return request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
  },
  login(payload) {
    return request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
  },
  me() {
    return request('/auth/me');
  },
  logout() {
    return request('/auth/logout', { method: 'POST' });
  },
  myWorkspaces() {
    return request('/workspaces/mine');
  },
  createWorkspace(payload = { mode: 'personal' }) {
    return request('/workspaces', { method: 'POST', body: JSON.stringify(payload) });
  },
  getWorkspace(id) {
    return request(`/workspaces/${id}`);
  },
  loadSample(id, dataset) {
    return request(`/workspaces/${id}/sample`, { method: 'POST', body: JSON.stringify({ dataset }) });
  },
  uploadFiles(id, files, isPrivate = false) {
    const form = new FormData();
    for (const file of files) form.append('files', file);
    form.append('isPrivate', String(Boolean(isPrivate)));
    return request(`/workspaces/${id}/ingest`, { method: 'POST', body: form });
  },
  ingestPaste(id, payload) {
    return request(`/workspaces/${id}/ingest`, { method: 'POST', body: JSON.stringify(payload) });
  },
  toggleEvidencePrivacy(id, evId, isPrivate) {
    return request(`/workspaces/${id}/evidence/${evId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPrivate }),
    });
  },
  updatePrivacyTerms(id, terms) {
    return request(`/workspaces/${id}/privacy-terms`, {
      method: 'PATCH',
      body: JSON.stringify({ terms }),
    });
  },
  deleteSource(id, sourceId) {
    return request(`/workspaces/${id}/sources/${sourceId}`, { method: 'DELETE' });
  },
  analyze(id, force = false) {
    return request(`/workspaces/${id}/analyze`, { method: 'POST', body: JSON.stringify({ force }) });
  },
  challengeInsight(id, insId, payload) {
    return request(`/workspaces/${id}/insights/${insId}/challenge`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  askChat(id, payload) {
    return request(`/workspaces/${id}/chat`, { method: 'POST', body: JSON.stringify({ ...payload, stream: false }) });
  },
  /**
   * Streams chat answer tokens over SSE from the LangChain backend.
   */
  async streamChat(id, payload, { onToken, onDone, onError }) {
    const res = await fetch(`${API_BASE}/workspaces/${id}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({ ...payload, stream: true }),
    });
    if (!res.ok || !res.body) {
      throw await parseError(res);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split('\n\n');
      buffer = frames.pop() || '';

      for (const frame of frames) {
        const lines = frame.split('\n');
        let event = 'message';
        let dataRaw = '';
        for (const line of lines) {
          if (line.startsWith('event:')) event = line.slice(6).trim();
          if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
        }
        if (!dataRaw) continue;
        try {
          const parsed = JSON.parse(dataRaw);
          if (event === 'token' && onToken) onToken(parsed.token || '');
          else if (event === 'done' && onDone) onDone(parsed);
          else if (event === 'error' && onError) onError(new Error(parsed.error || 'Stream error'));
        } catch {
          // ignore malformed partial frame
        }
      }
    }
  },
  generatePlan(id, payload) {
    return request(`/workspaces/${id}/plan`, { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePlan(id, payload) {
    return request(`/workspaces/${id}/plan`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  generateStory(id, payload) {
    return request(`/workspaces/${id}/story`, { method: 'POST', body: JSON.stringify(payload) });
  },
  storyExportUrl(id, format = 'md') {
    return `${API_BASE}/workspaces/${id}/story/export?format=${encodeURIComponent(format)}`;
  },
  async fetchStoryExport(id, format = 'md') {
    const res = await fetch(`${API_BASE}/workspaces/${id}/story/export?format=${encodeURIComponent(format)}`, {
      headers: { ...authHeader() },
    });
    if (!res.ok) throw await parseError(res);
    const blob = await res.blob();
    const text = await blob.text();
    const disposition = res.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/i);
    return {
      blob,
      text,
      filename: match ? match[1] : `yearlens-story.${format === 'html' ? 'html' : 'md'}`,
    };
  },
};
