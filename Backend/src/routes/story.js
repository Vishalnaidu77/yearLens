import { Router } from 'express';
import { assertWorkspaceAccess } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { GenerateStorySchema } from '../schemas/api.js';
import { generateWorkspaceStory, renderStoryHtml, renderStoryMarkdown } from '../services/storyService.js';
import { workspaceStore } from '../store/workspaceStore.js';

export function createStoryRouter({ store = workspaceStore, modelProvider } = {}) {
  const router = Router();

  router.post('/:id/story', aiRateLimiter, async (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { tone, includeTitle } = GenerateStorySchema.parse(req.body || {});
    const model = modelProvider ? modelProvider('story') : undefined;
    const result = await generateWorkspaceStory({ store, workspace: ws, tone, includeTitle, model });
    res.json({ ...result, workspace: store.serialize(ws) });
  });

  router.get('/:id/story/export', (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    if (!ws.story) {
      const err = new Error('Generate a shareable story before exporting.');
      err.status = 400;
      throw err;
    }
    if (ws.storyVerification && !ws.storyVerification.verified) {
      const err = new Error('Export blocked: privacy verification detected potential sensitive content. Please regenerate.');
      err.status = 409;
      err.code = 'PRIVACY_CHECK_FAILED';
      throw err;
    }

    const format = String(req.query.format || 'md').toLowerCase();
    const safeSlug = String(ws.title || 'yearlens-story')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'yearlens-story';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (format === 'html') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}.html"`);
      return res.send(renderStoryHtml(ws.story));
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}.md"`);
    return res.send(renderStoryMarkdown(ws.story));
  });

  return router;
}
