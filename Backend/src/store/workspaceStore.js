import { createHash, randomUUID } from 'node:crypto';

/**
 * In-memory workspace store with SHA-256 content-hash caching and stale-sync tracking.
 * Designed for fast zero-setup demos and clean testability.
 */
export class WorkspaceStore {
  constructor() {
    /** @type {Map<string, object>} */
    this.workspaces = new Map();
  }

  create({ mode = 'personal', title, year = 2025, ownerId = null } = {}) {
    const id = `ws_${randomUUID().slice(0, 12)}`;
    const workspace = {
      id,
      ownerId,
      mode,
      title: title || (mode === 'team' ? 'Team Year in Review' : 'My Year in Review'),
      year,
      sources: [],
      evidence: [],
      privacyTerms: [],
      analysis: null,
      analysisHash: null,
      revisions: [],
      chatHistory: [],
      plan: null,
      planStale: false,
      story: null,
      storyVerification: null,
      storyStale: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.workspaces.set(id, workspace);
    return workspace;
  }

  get(id) {
    return this.workspaces.get(id) || null;
  }

  mustGet(id) {
    const ws = this.get(id);
    if (!ws) {
      const err = new Error(`Workspace "${id}" not found. The server may have restarted — create a new workspace and retry.`);
      err.status = 404;
      err.code = 'WORKSPACE_NOT_FOUND';
      throw err;
    }
    return ws;
  }

  /**
   * Deterministic hash of evidence + privacy state used to skip duplicate LLM analysis calls.
   */
  computeEvidenceHash(ws) {
    const payload = JSON.stringify({
      mode: ws.mode,
      evidence: ws.evidence.map((e) => ({ id: e.id, fp: e.fingerprint, p: e.isPrivate })),
    });
    return createHash('sha256').update(payload).digest('hex').slice(0, 20);
  }

  touch(ws) {
    ws.updatedAt = new Date().toISOString();
  }

  listByOwner(ownerId) {
    return [...this.workspaces.values()]
      .filter((ws) => ws.ownerId && String(ws.ownerId) === String(ownerId))
      .map((ws) => ({
        id: ws.id,
        title: ws.title,
        mode: ws.mode,
        year: ws.year,
        evidenceCount: ws.evidence.length,
        hasAnalysis: Boolean(ws.analysis),
        updatedAt: ws.updatedAt,
      }));
  }

  /**
   * Returns a clean JSON snapshot for API responses (stripping internal fingerprints).
   */
  serialize(ws) {
    const privateCount = ws.evidence.filter((e) => e.isPrivate).length;
    return {
      id: ws.id,
      ownerId: ws.ownerId || null,
      mode: ws.mode,
      title: ws.title,
      year: ws.year,
      sources: ws.sources,
      evidence: ws.evidence.map(({ fingerprint: _fp, ...rest }) => rest),
      stats: {
        sourceCount: ws.sources.length,
        evidenceCount: ws.evidence.length,
        privateCount,
        revisionCount: ws.revisions.length,
      },
      privacyTerms: ws.privacyTerms,
      analysis: ws.analysis,
      analysisStale: Boolean(ws.analysis && ws.analysisHash !== this.computeEvidenceHash(ws)),
      revisions: ws.revisions,
      chatHistory: ws.chatHistory,
      plan: ws.plan,
      planStale: ws.planStale,
      story: ws.story,
      storyVerification: ws.storyVerification,
      storyStale: ws.storyStale,
      createdAt: ws.createdAt,
      updatedAt: ws.updatedAt,
    };
  }
}

export const workspaceStore = new WorkspaceStore();
