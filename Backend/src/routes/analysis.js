import { Router } from 'express';
import { assertWorkspaceAccess } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { AnalyzeRequestSchema, ChallengeInsightSchema } from '../schemas/api.js';
import { analyzeWorkspace, challengeInsight } from '../services/analysisService.js';
import { workspaceStore } from '../store/workspaceStore.js';

export function createAnalysisRouter({ store = workspaceStore, modelProvider } = {}) {
  const router = Router();

  router.post('/:id/analyze', aiRateLimiter, async (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { force } = AnalyzeRequestSchema.parse(req.body || {});
    const model = modelProvider ? modelProvider('analyze') : undefined;
    const { analysis, cached } = await analyzeWorkspace({ store, workspace: ws, force, model });
    res.json({ cached, analysis, workspace: store.serialize(ws) });
  });

  router.post('/:id/insights/:insId/challenge', aiRateLimiter, async (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { challenge, preferredAction } = ChallengeInsightSchema.parse(req.body || {});
    const model = modelProvider ? modelProvider('challenge') : undefined;
    const result = await challengeInsight({
      store,
      workspace: ws,
      insightId: req.params.insId,
      challenge,
      preferredAction,
      model,
    });
    res.json({ ...result, workspace: store.serialize(ws) });
  });

  return router;
}
