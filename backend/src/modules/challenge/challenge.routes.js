import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { optionalChallengeApiKey } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { processReply } from '../conversations/reply.service.js';
import {
  getContextCounts,
  pushVersionedContext,
  wipeChallengeState,
} from '../ingestion/context.service.js';
import { processTick } from '../triggers/tick.service.js';

const startTimeMs = Date.now();
export const challengeRouter = Router();

challengeRouter.use(optionalChallengeApiKey);

const contextSchema = z.object({
  scope: z.string().min(1),
  context_id: z.string().min(1),
  version: z.number().int(),
  payload: z.record(z.any()),
  delivered_at: z.string().optional().default(''),
});

const tickSchema = z.object({
  now: z.string().default(() => new Date().toISOString()),
  available_triggers: z.array(z.string()).default([]),
});

const replySchema = z.object({
  conversation_id: z.string().min(1),
  merchant_id: z.string().nullable().optional(),
  customer_id: z.string().nullable().optional(),
  from_role: z.string().optional().default('merchant'),
  message: z.string(),
  received_at: z.string().optional().default(''),
  turn_number: z.number().int().optional().default(1),
});

challengeRouter.get('/healthz', async (_req, res, next) => {
  try {
    const counts = await getContextCounts();
    const uptimeSeconds = Math.floor((Date.now() - startTimeMs) / 1000);
    res.json({
      status: 'ok',
      uptime_seconds: uptimeSeconds,
      contexts_loaded: counts,
    });
  } catch (err) {
    next(err);
  }
});

challengeRouter.get('/metadata', (_req, res) => {
  res.json({
    team_name: env.TEAM_NAME,
    team_members: env.TEAM_MEMBERS.split(',').map((m) => m.trim()).filter(Boolean),
    model: env.MODEL_NAME || env.LLM_MODEL || 'gemini-2.0-flash',
    approach:
      '4-context composition engine: provider-independent LLM (Gemini default) with deterministic fallback. Trigger-kind dispatch, auto-reply escalation, intent-aware reply routing, PostgreSQL persistence.',
    contact_email: env.CONTACT_EMAIL,
    version: env.APP_VERSION,
    submitted_at: env.SUBMITTED_AT,
  });
});

challengeRouter.post('/context', validate({ body: contextSchema }), async (req, res, next) => {
  try {
    const result = await pushVersionedContext({
      scope: req.body.scope,
      context_id: req.body.context_id,
      version: req.body.version,
      payload: req.body.payload,
      isDemo: false,
    });
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
});

challengeRouter.post('/tick', validate({ body: tickSchema }), async (req, res) => {
  try {
    const actions = await processTick({
      availableTriggers: req.body.available_triggers,
      nowStr: req.body.now,
    });
    res.json({ actions });
  } catch (err) {
    logger.error({ err }, 'Error in /v1/tick');
    res.json({ actions: [] });
  }
});

challengeRouter.post('/reply', validate({ body: replySchema }), async (req, res) => {
  try {
    const result = await processReply(req.body);
    res.json(result);
  } catch (err) {
    logger.error({ err }, 'Error in /v1/reply');
    res.json({
      action: 'end',
      rationale: `Error processing reply: ${String(err?.message || err).slice(0, 100)}`,
    });
  }
});

challengeRouter.post('/teardown', async (_req, res, next) => {
  try {
    await wipeChallengeState();
    res.json({
      status: 'wiped',
      message: 'All state cleared.',
    });
  } catch (err) {
    next(err);
  }
});
