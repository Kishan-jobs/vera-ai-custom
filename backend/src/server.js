import { createApp } from './app.js';
import { env, resolveProviderApiKey } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  const hasKey = Boolean(resolveProviderApiKey(env.LLM_PROVIDER));
  logger.info(
    {
      host: env.HOST,
      port: env.PORT,
      provider: env.LLM_PROVIDER,
      llmConfigured: hasKey,
    },
    hasKey
      ? 'VeraAI backend started with active LLM provider'
      : 'VeraAI backend started (no LLM API key configured — deterministic fallback active)',
  );
});

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down VeraAI backend');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
