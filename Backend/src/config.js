import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173,https://yearlens.vercel.app'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_MODEL: z.string().min(1).default('google/gemini-2.5-flash'),
  OPENROUTER_FALLBACK_MODEL: z.string().optional().default('meta-llama/llama-3.3-70b-instruct'),
  OPENROUTER_SITE_URL: z.string().default('http://localhost:5173'),
  OPENROUTER_APP_NAME: z.string().default('YearLens'),
  MONGO_URI: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(25).default(5),
  MAX_CONTEXT_TOKENS: z.coerce.number().int().min(2000).max(120000).default(24000),
});

/**
 * Loads and validates runtime configuration from environment variables.
 * Never logs or exposes secret API keys or credentials.
 */
export function loadConfig(env = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid server configuration: ${details}`);
  }
  const data = parsed.data;
  const envOrigins = data.FRONTEND_ORIGIN.split(',')
    .map((o) => o.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);
  const frontendOrigins = [...new Set([...envOrigins, 'https://yearlens.vercel.app'])];

  const configuredJwtSecret = data.JWT_SECRET.trim();
  const jwtSecret = configuredJwtSecret || randomBytes(48).toString('hex');

  return {
    port: data.PORT,
    nodeEnv: data.NODE_ENV,
    frontendOrigins,
    openRouterApiKey: data.OPENROUTER_API_KEY.trim(),
    openRouterBaseUrl: data.OPENROUTER_BASE_URL,
    openRouterModel: data.OPENROUTER_MODEL,
    openRouterFallbackModel: data.OPENROUTER_FALLBACK_MODEL.trim(),
    openRouterSiteUrl: data.OPENROUTER_SITE_URL,
    openRouterAppName: data.OPENROUTER_APP_NAME,
    mongoUri: data.MONGO_URI.trim(),
    jwtSecret,
    jwtSecretConfigured: Boolean(configuredJwtSecret),
    jwtExpiresIn: data.JWT_EXPIRES_IN.trim(),
    maxUploadBytes: Math.round(data.MAX_UPLOAD_MB * 1024 * 1024),
    maxContextTokens: data.MAX_CONTEXT_TOKENS,
  };
}

export const config = loadConfig();
