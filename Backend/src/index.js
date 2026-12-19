import { isOpenRouterConfigured } from './ai/openRouterClient.js';
import { createApp } from './app.js';
import { config } from './config.js';
import { connectDatabase, disconnectDatabase } from './db/connect.js';

const app = createApp();

async function start() {
  let dbStatus = 'not configured (MONGO_URI missing)';
  if (config.mongoUri) {
    try {
      await connectDatabase(config.mongoUri);
      dbStatus = 'connected';
    } catch (err) {
      dbStatus = `connection failed (${err.message})`;
      console.error(`MongoDB warning: ${err.message}`);
    }
  }

  if (!config.jwtSecretConfigured) {
    console.warn('JWT_SECRET not set in environment — using ephemeral process secret. Set JWT_SECRET in production!');
  }

  const server = app.listen(config.port, () => {
    const aiStatus = isOpenRouterConfigured() ? `enabled (${config.openRouterModel})` : 'missing OPENROUTER_API_KEY';
    console.log(
      `YearLens Backend running on port ${config.port} | OpenRouter: ${aiStatus} | MongoDB: ${dbStatus} | CORS: ${config.frontendOrigins.join(', ')}`
    );
  });

  function shutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
