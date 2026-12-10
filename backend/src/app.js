import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './config/swagger.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { aiMonitoringRouter } from './modules/ai-monitoring/ai-monitoring.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { challengeRouter } from './modules/challenge/challenge.routes.js';
import { conversationsRouter } from './modules/conversations/conversations.routes.js';
import { merchantsRouter } from './modules/merchants/merchants.routes.js';
import { promptsRouter } from './modules/prompts/prompts.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { triggersRouter } from './modules/triggers/triggers.routes.js';
import { usersRouter } from './modules/users/users.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.CORS_ORIGIN === '*') return callback(null, true);
        const allowed = env.CORS_ORIGIN.split(',').map((s) => s.trim());
        if (allowed.includes(origin) || origin.endsWith('.vercel.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/', (_req, res) => {
    res.json({
      service: 'VeraAI — Merchant Communication & Management Platform',
      version: env.APP_VERSION,
      docs: '/api/docs',
      challengeEndpoints: ['/v1/healthz', '/v1/metadata', '/v1/context', '/v1/tick', '/v1/reply'],
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));

  // Magicpin challenge compatibility endpoints
  app.use('/v1', challengeRouter);

  // Authenticated SaaS platform REST APIs
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/merchants', merchantsRouter);
  app.use('/api/v1/triggers', triggersRouter);
  app.use('/api/v1/conversations', conversationsRouter);
  app.use('/api/v1/prompts', promptsRouter);
  app.use('/api/v1/ai-monitoring', aiMonitoringRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/settings', settingsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
