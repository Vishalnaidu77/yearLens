import { randomUUID } from 'node:crypto';
import { runAnalyzeChain } from '../ai/chains/analyzeChain.js';
import { runChallengeChain } from '../ai/chains/challengeChain.js';

/**
 * Orchestrates analysis with SHA-256 content-hash caching and insight challenge/revision tracking.
 */
export async function analyzeWorkspace({ store, workspace, force = false, model }) {
  if (workspace.evidence.length === 0) {
    const err = new Error('Add at least one note, CSV, calendar, log, or sample dataset before running analysis.');
    err.status = 400;
    err.code = 'NO_EVIDENCE';
    throw err;
  }

  const currentHash = store.computeEvidenceHash(workspace);
  if (!force && workspace.analysis && workspace.analysisHash === currentHash) {
    return { analysis: workspace.analysis, cached: true };
  }

  const analysis = await runAnalyzeChain({
    evidence: workspace.evidence,
    mode: workspace.mode,
    year: workspace.year,
    model,
  });

  workspace.analysis = analysis;
  workspace.analysisHash = currentHash;
  workspace.year = analysis.year || workspace.year;
  if (workspace.plan) workspace.planStale = true;
  if (workspace.story) workspace.storyStale = true;
  store.touch(workspace);

  return { analysis, cached: false };
}

/**
 * Challenges/reshapes an existing insight, appends a Revision Log record,
 * and marks downstream Plan & Story as stale so the user can sync them cleanly.
 */
export async function challengeInsight({ store, workspace, insightId, challenge, preferredAction, model }) {
  if (!workspace.analysis) {
    const err = new Error('Run year analysis before challenging an insight.');
    err.status = 400;
    throw err;
  }

  const idx = workspace.analysis.insights.findIndex((i) => i.id === insightId);
  if (idx === -1) {
    const err = new Error(`Insight "${insightId}" not found.`);
    err.status = 404;
    throw err;
  }

  const original = workspace.analysis.insights[idx];
  const result = await runChallengeChain({
    insight: original,
    challenge,
    preferredAction,
    evidence: workspace.evidence,
    model,
  });

  const updatedInsight = {
    ...original,
    title: result.revisedTitle || original.title,
    claim: result.revisedClaim || original.claim,
    honestyNote: result.revisedHonestyNote || original.honestyNote,
    confidence: result.revisedConfidence || original.confidence,
    evidenceIds: result.evidenceIds?.length ? result.evidenceIds : original.evidenceIds,
    status: result.updatedStatus,
    revisionCount: (original.revisionCount || 0) + 1,
    lastRevisedAt: new Date().toISOString(),
  };

  workspace.analysis.insights[idx] = updatedInsight;

  const revision = {
    id: `rev_${randomUUID().slice(0, 8)}`,
    insightId: original.id,
    originalTitle: original.title,
    originalClaim: original.claim,
    originalStatus: original.status,
    userChallenge: challenge,
    assistantResponse: result.assistantResponse,
    updatedTitle: updatedInsight.title,
    updatedClaim: updatedInsight.claim,
    updatedStatus: updatedInsight.status,
    whatChanged: result.whatChanged,
    evidenceIds: updatedInsight.evidenceIds,
    createdAt: new Date().toISOString(),
  };

  workspace.revisions.unshift(revision);
  if (workspace.plan) workspace.planStale = true;
  if (workspace.story) workspace.storyStale = true;
  store.touch(workspace);

  return { insight: updatedInsight, revision };
}
