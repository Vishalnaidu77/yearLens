import { createHash, randomUUID } from 'node:crypto';

const DEFAULT_MAX_WORKSPACES = 200;
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

/**
 * Bounded in-memory workspace store with TTL + LRU-style capacity eviction
 * and cached SHA-256 evidence hashes to avoid redundant work and memory leaks.
 */
export class WorkspaceStore {
  constructor({ maxWorkspaces = DEFAULT_MAX_WORKSPACES, ttlMs = DEFAULT_TTL_MS } = {}) {
    /** @type {Map<string, object>} */
    this.workspaces = new Map();
    this.maxWorkspaces = maxWorkspaces;
    this.ttlMs = ttlMs;
  }

  /**
   * Removes expired workspaces and enforces the max capacity cap (oldest updated first).
   */
  evictIfNeeded(now = Date.now()) {
    for (const [id, ws] of this.workspaces.entries()) {
      if (ws.lastAccessMs && now - ws.lastAccessMs > this.ttlMs) {
        this.workspaces.delete(id);
      }
    }
    while (this.workspaces.size >= this.maxWorkspaces) {
      const oldestKey = this.workspaces.keys().next().value;
      if (oldestKey === undefined) break;
      this.workspaces.delete(oldestKey);
    }
  }

  create({ mode = 'personal', title, year = 2025, ownerId = null } = {}) {
    this.evictIfNeeded();
    const id = `ws_${randomUUID().slice(0, 12)}`;
    const nowIso = new Date().toISOString();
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
      cachedEvidenceHash: null,
      revisions: [],
      chatHistory: [],
      plan: null,
      planStale: false,
      story: null,
      storyVerification: null,
      storyStale: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastAccessMs: Date.now(),
    };
    this.workspaces.set(id, workspace);
    return workspace;
  }

  get(id) {
    const ws = this.workspaces.get(id) || null;
    if (!ws) return null;
    const now = Date.now();
    if (ws.lastAccessMs && now - ws.lastAccessMs > this.ttlMs) {
      this.workspaces.delete(id);
      return null;
    }
    // Refresh LRU order & access timestamp
    ws.lastAccessMs = now;
    this.workspaces.delete(id);
    this.workspaces.set(id, ws);
    return ws;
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
   * Deterministic SHA-256 hash of evidence + privacy state, cached until touch() invalidates it.
   */
  computeEvidenceHash(ws) {
    if (ws.cachedEvidenceHash) return ws.cachedEvidenceHash;
    const hasher = createHash('sha256');
    hasher.update(ws.mode);
    hasher.update('|');
    for (const e of ws.evidence) {
      hasher.update(`${e.id}:${e.fingerprint}:${e.isPrivate ? 1 : 0};`);
    }
    const digest = hasher.digest('hex').slice(0, 20);
    ws.cachedEvidenceHash = digest;
    return digest;
  }

  touch(ws) {
    ws.updatedAt = new Date().toISOString();
    ws.lastAccessMs = Date.now();
    ws.cachedEvidenceHash = null;
  }

  listByOwner(ownerId) {
    const now = Date.now();
    const target = String(ownerId);
    const results = [];
    for (const ws of this.workspaces.values()) {
      if (ws.lastAccessMs && now - ws.lastAccessMs > this.ttlMs) continue;
      if (ws.ownerId && String(ws.ownerId) === target) {
        results.push({
          id: ws.id,
          title: ws.title,
          mode: ws.mode,
          year: ws.year,
          evidenceCount: ws.evidence.length,
          hasAnalysis: Boolean(ws.analysis),
          updatedAt: ws.updatedAt,
        });
      }
    }
    return results;
  }

  /**
   * Single-pass serialization stripping internal fingerprints and access timestamps.
   */
  serialize(ws) {
    let privateCount = 0;
    const evidence = new Array(ws.evidence.length);
    for (let i = 0; i < ws.evidence.length; i += 1) {
      const { fingerprint: _fp, ...rest } = ws.evidence[i];
      if (rest.isPrivate) privateCount += 1;
      evidence[i] = rest;
    }

    return {
      id: ws.id,
      ownerId: ws.ownerId || null,
      mode: ws.mode,
      title: ws.title,
      year: ws.year,
      sources: ws.sources,
      evidence,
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
