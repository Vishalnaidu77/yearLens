import { Router } from 'express';
import { assertWorkspaceAccess } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { ChatRequestSchema } from '../schemas/api.js';
import { askWorkspace, streamAskWorkspace } from '../services/chatService.js';
import { workspaceStore } from '../store/workspaceStore.js';

export function createChatRouter({ store = workspaceStore, modelProvider } = {}) {
  const router = Router();

  router.post('/:id/chat', aiRateLimiter, async (req, res) => {
    const ws = store.mustGet(req.params.id);
    assertWorkspaceAccess(ws, req);
    const { question, focusInsightId, stream } = ChatRequestSchema.parse(req.body || {});
    const model = modelProvider ? modelProvider('chat', { streaming: stream }) : undefined;

    if (!stream) {
      const result = await askWorkspace({ store, workspace: ws, question, focusInsightId, model });
      return res.json({ ...result, workspace: store.serialize(ws) });
    }

    // Server-Sent Events streaming via LangChain .stream()
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const result = await streamAskWorkspace({
        store,
        workspace: ws,
        question,
        focusInsightId,
        model,
        onToken: (token) => writeEvent('token', { token }),
      });
      writeEvent('done', { ...result, workspace: store.serialize(ws) });
      res.end();
    } catch (err) {
      writeEvent('error', { error: err?.message || 'Streaming failed.', code: err?.code || 'STREAM_ERROR' });
      res.end();
    }
    return undefined;
  });

  return router;
}
