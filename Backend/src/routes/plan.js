import { Router } from 'express';
import { assertWorkspaceAccess } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { GeneratePlanSchema, UpdatePlanSchema } from '../schemas/api.js';
import { generateWorkspacePlan, updateWorkspacePlan } from '../services/planService.js';
import { workspaceStore } from '../store/workspaceStore.js';

export function createPlanRouter({ store = workspaceStore, modelProvider } = {}) {
  const router = Router();

  router.post('/:id/plan', aiRateLimiter, async (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { style, notes } = GeneratePlanSchema.parse(req.body || {});
    const model = modelProvider ? modelProvider('plan') : undefined;
    const plan = await generateWorkspacePlan({ store, workspace: ws, style, notes, model });
    res.json({ plan, workspace: store.serialize(ws) });
  });

  router.patch('/:id/plan', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const payload = UpdatePlanSchema.parse(req.body || {});
    const plan = updateWorkspacePlan({ store, workspace: ws, payload });
    res.json({ plan, workspace: store.serialize(ws) });
  });

  return router;
}
