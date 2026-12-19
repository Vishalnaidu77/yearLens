import { isOpenRouterConfigured } from './ai/openRouterClient.js';
import { createApp } from './app.js';
import { config } from './config.js';

const app = createApp();

const server = app.listen(config.port, () => {
  const aiStatus = isOpenRouterConfigured() ? `enabled (${config.openRouterModel})` : 'missing OPENROUTER_API_KEY';
  console.log(
    `YearLens Backend running on port ${config.port} | OpenRouter: ${aiStatus} | CORS: ${config.frontendOrigins.join(', ')}`
  );
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
