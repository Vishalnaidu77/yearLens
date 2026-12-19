import { Router } from 'express';
import { isOpenRouterConfigured } from '../ai/openRouterClient.js';
import { config } from '../config.js';
import { isDatabaseConnected } from '../db/connect.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'yearlens-backend',
    aiConfigured: isOpenRouterConfigured(),
    dbConnected: isDatabaseConnected(),
    authConfigured: Boolean(config.mongoUri),
    model: config.openRouterModel,
    fallbackModel: config.openRouterFallbackModel || null,
    timestamp: new Date().toISOString(),
  });
});
