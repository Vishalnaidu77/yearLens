import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAnalysisRouter } from './routes/analysis.js';
import { createChatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';
import { createPlanRouter } from './routes/plan.js';
import { createStoryRouter } from './routes/story.js';
import { createWorkspaceRouter } from './routes/workspace.js';
import { workspaceStore } from './store/workspaceStore.js';

/**
 * Express app factory accepting optional store & modelProvider overrides for clean testing.
 */
export function createApp({ store = workspaceStore, modelProvider } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));

  const allowedOrigins = new Set(config.frontendOrigins);
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.has(origin)) return cb(null, true);
        return cb(new Error('CORS origin not allowed'));
      },
      credentials: false,
    })
  );

  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/workspaces', createWorkspaceRouter(store));
  app.use('/api/workspaces', createAnalysisRouter({ store, modelProvider }));
  app.use('/api/workspaces', createChatRouter({ store, modelProvider }));
  app.use('/api/workspaces', createPlanRouter({ store, modelProvider }));
  app.use('/api/workspaces', createStoryRouter({ store, modelProvider }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
