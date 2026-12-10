import { Router } from 'express';
import { z } from 'zod';
import { TRIGGER_KIND_TEMPLATES } from '../../ai/fallback/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { pushVersionedContext } from '../ingestion/context.service.js';
import { processTick } from './tick.service.js';

export const triggersRouter = Router();
triggersRouter.use(authenticate);

const createTriggerSchema = z.object({
  externalId: z.string().min(2).optional(),
  kind: z.string().min(2),
  scope: z.enum(['merchant', 'customer']).default('merchant'),
  merchantExternalId: z.string().min(1),
  customerExternalId: z.string().nullable().optional(),
  urgency: z.coerce.number().int().min(1).max(5).default(3),
  suppressionKey: z.string().optional().default(''),
  expiresAt: z.string().nullable().optional(),
  payload: z.record(z.any()).default({}),
});

triggersRouter.get('/kinds', (_req, res) => {
  res.json({ kinds: Object.keys(TRIGGER_KIND_TEMPLATES) });
});

triggersRouter.get('/', async (req, res, next) => {
  try {
    const { status = '', kind = '', merchantId = '' } = req.query;
    const where = {};
    if (status) where.status = String(status);
    if (kind) where.kind = String(kind);
    if (merchantId) where.merchantExternalId = String(merchantId);

    const [items, suppressions] = await Promise.all([
      prisma.trigger.findMany({ where, orderBy: [{ urgency: 'desc' }, { createdAt: 'desc' }] }),
      prisma.suppressionRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    ]);

    res.json({ items, suppressions });
  } catch (err) {
    next(err);
  }
});

triggersRouter.post(
  '/',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({ body: createTriggerSchema }),
  async (req, res, next) => {
    try {
      const b = req.body;
      const externalId = b.externalId || `trg_${b.kind}_${Date.now().toString().slice(-6)}`;
      const suppressionKey = b.suppressionKey || `${b.kind}:${b.merchantExternalId}:${Date.now()}`;

      await pushVersionedContext({
        scope: 'trigger',
        context_id: externalId,
        version: 1,
        payload: {
          kind: b.kind,
          scope: b.scope,
          merchant_id: b.merchantExternalId,
          customer_id: b.customerExternalId || null,
          urgency: b.urgency,
          suppression_key: suppressionKey,
          expires_at: b.expiresAt || '',
          payload: b.payload,
        },
        isDemo: false,
      });

      const created = await prisma.trigger.findUnique({ where: { externalId } });
      res.status(201).json({ item: created });
    } catch (err) {
      next(err);
    }
  },
);

triggersRouter.post('/tick', requireRole('ADMIN', 'MANAGER', 'OPERATOR'), async (req, res, next) => {
  try {
    const schema = z.object({
      triggerIds: z.array(z.string()).optional().default([]),
    });
    const { triggerIds } = schema.parse(req.body || {});
    const actions = await processTick({
      availableTriggers: triggerIds,
      nowStr: new Date().toISOString(),
    });
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'RUN_TICK',
        resource: 'trigger',
        details: { dispatchedCount: actions.length },
      },
    });
    res.json({ actions });
  } catch (err) {
    next(err);
  }
});

triggersRouter.delete('/suppressions/:key', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    await prisma.suppressionRecord.deleteMany({
      where: { suppressionKey: req.params.key },
    });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

triggersRouter.delete('/:externalId', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const existing = await prisma.trigger.findUnique({ where: { externalId: req.params.externalId } });
    if (!existing) throw new NotFoundError('Trigger not found');
    await prisma.trigger.delete({ where: { externalId: req.params.externalId } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
