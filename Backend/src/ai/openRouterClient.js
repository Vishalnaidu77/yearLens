import { ChatOpenRouter } from '@langchain/openrouter';
import { config } from '../config.js';

/**
 * Checks whether an OpenRouter API key is present without exposing it.
 */
export function isOpenRouterConfigured(cfg = config) {
  return Boolean(cfg.openRouterApiKey && cfg.openRouterApiKey.length > 10 && !cfg.openRouterApiKey.includes('your_openrouter'));
}

/**
 * Creates a configured LangChain ChatOpenRouter model instance.
 * Supports automatic OpenRouter fallback routing when OPENROUTER_FALLBACK_MODEL is set.
 */
export function createOpenRouterModel({ temperature = 0.2, maxTokens = 4096, streaming = false, cfg = config } = {}) {
  if (!isOpenRouterConfigured(cfg)) {
    const err = new Error(
      'OPENROUTER_API_KEY is not configured in Backend/.env. Add your key and restart the server to run AI analysis.'
    );
    err.status = 503;
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const models = [cfg.openRouterModel];
  if (cfg.openRouterFallbackModel && cfg.openRouterFallbackModel !== cfg.openRouterModel) {
    models.push(cfg.openRouterFallbackModel);
  }

  return new ChatOpenRouter({
    apiKey: cfg.openRouterApiKey,
    model: cfg.openRouterModel,
    baseURL: cfg.openRouterBaseUrl,
    temperature,
    maxTokens,
    streaming,
    siteUrl: cfg.openRouterSiteUrl,
    siteName: cfg.openRouterAppName,
    ...(models.length > 1 ? { models, route: 'fallback' } : {}),
  });
}

/**
 * Executes an async AI operation with exponential backoff for transient 429/5xx errors.
 */
export async function withRetry(fn, { retries = 2, baseDelayMs = 800 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const status = err?.status || err?.statusCode || err?.response?.status;
      const message = String(err?.message || '').toLowerCase();
      const isTransient =
        status === 429 ||
        (status >= 500 && status < 600) ||
        message.includes('rate limit') ||
        message.includes('timeout') ||
        message.includes('temporarily');

      if (!isTransient || attempt === retries) {
        throw err;
      }
      const delay = baseDelayMs * 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}
