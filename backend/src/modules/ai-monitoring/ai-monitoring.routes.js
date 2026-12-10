import { Router } from 'express';
import { z } from 'zod';
import { getRuntimeAiConfig, SUPPORTED_PROVIDERS } from '../../ai/provider.factory.js';
import { encryptSecret, maskSecret } from '../../lib/crypto.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

export const aiMonitoringRouter = Router();
aiMonitoringRouter.use(authenticate);

aiMonitoringRouter.get('/logs', async (req, res, next) => {
  try {
    const { status = '', provider = '', triggerKind = '', limit = '100' } = req.query;
    const where = {};
    if (status) where.status = String(status);
    if (provider) where.provider = String(provider);
    if (triggerKind) where.triggerKind = String(triggerKind);

    const items = await prisma.aiExecutionLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Number(limit) || 100, 300),
    });

    const total = items.length;
    const byStatus = { SUCCESS: 0, REPAIRED: 0, FALLBACK: 0, FAILED: 0 };
    let latencySum = 0;
    let totalTokens = 0;

    for (const item of items) {
      byStatus[item.status] = (byStatus[item.status] || 0) + 1;
      latencySum += item.latencyMs || 0;
      totalTokens += (item.inputTokens || 0) + (item.outputTokens || 0);
    }

    res.json({
      items,
      summary: {
        total,
        byStatus,
        avgLatencyMs: total ? Math.round(latencySum / total) : 0,
        totalTokens,
      },
    });
  } catch (err) {
    next(err);
  }
});

aiMonitoringRouter.get('/config', async (_req, res, next) => {
  try {
    const cfg = await getRuntimeAiConfig();
    res.json({
      config: {
        provider: cfg.provider,
        model: cfg.model,
        temperature: cfg.temperature,
        timeoutMs: cfg.timeoutMs,
        fallbackEnabled: cfg.fallbackEnabled,
        enableLlmIntentFallback: cfg.enableLlmIntentFallback,
        hasApiKey: cfg.hasApiKey,
        maskedApiKey: cfg.apiKey ? maskSecret(cfg.apiKey) : '',
      },
      supportedProviders: SUPPORTED_PROVIDERS,
    });
  } catch (err) {
    next(err);
  }
});

aiMonitoringRouter.put(
  '/config',
  requireRole('ADMIN', 'MANAGER'),
  validate({
    body: z.object({
      provider: z.enum(['gemini', 'openai', 'anthropic', 'deepseek', 'groq']),
      model: z.string().min(1),
      temperature: z.number().min(0).max(2).default(0),
      timeoutMs: z.number().int().min(1000).max(60000).default(20000),
      fallbackEnabled: z.boolean().default(true),
      enableLlmIntentFallback: z.boolean().default(false),
      apiKeyOverride: z.string().optional(),
      clearApiKeyOverride: z.boolean().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const existing = await prisma.systemSetting.findUnique({ where: { key: 'ai_config' } });
      const prevVal = existing?.value && typeof existing.value === 'object' ? existing.value : {};

      const nextVal = {
        provider: req.body.provider,
        model: req.body.model,
        temperature: req.body.temperature,
        timeoutMs: req.body.timeoutMs,
        fallbackEnabled: req.body.fallbackEnabled,
        enableLlmIntentFallback: req.body.enableLlmIntentFallback,
        encryptedApiKey: prevVal.encryptedApiKey || '',
      };

      if (req.body.clearApiKeyOverride) {
        nextVal.encryptedApiKey = '';
      } else if (req.body.apiKeyOverride && req.body.apiKeyOverride.trim()) {
        nextVal.encryptedApiKey = encryptSecret(req.body.apiKeyOverride.trim());
      }

      await prisma.systemSetting.upsert({
        where: { key: 'ai_config' },
        update: { value: nextVal, updatedBy: req.user.email },
        create: {
          key: 'ai_config',
          value: nextVal,
          description: 'Active LLM provider, model, temperature, timeout, and deterministic fallback settings.',
          updatedBy: req.user.email,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'UPDATE_AI_CONFIG',
          resource: 'ai_config',
          details: { provider: req.body.provider, model: req.body.model },
        },
      });

      const cfg = await getRuntimeAiConfig();
      res.json({
        config: {
          provider: cfg.provider,
          model: cfg.model,
          temperature: cfg.temperature,
          timeoutMs: cfg.timeoutMs,
          fallbackEnabled: cfg.fallbackEnabled,
          enableLlmIntentFallback: cfg.enableLlmIntentFallback,
          hasApiKey: cfg.hasApiKey,
          maskedApiKey: cfg.apiKey ? maskSecret(cfg.apiKey) : '',
        },
      });
    } catch (err) {
      next(err);
    }
  },
);
