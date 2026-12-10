import { Router } from 'express';
import { z } from 'zod';
import { composerService } from '../../ai/composer.service.js';
import { NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { loadContextView } from '../ingestion/context.service.js';

export const promptsRouter = Router();
promptsRouter.use(authenticate);

const createPromptSchema = z.object({
  key: z.string().min(2),
  name: z.string().min(2),
  description: z.string().optional().default(''),
  systemPrompt: z.string().min(10),
  userTemplate: z.string().min(10),
  activate: z.boolean().optional().default(true),
});

promptsRouter.get('/', async (_req, res, next) => {
  try {
    const items = await prisma.promptTemplate.findMany({
      orderBy: [{ key: 'asc' }, { version: 'desc' }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

promptsRouter.post(
  '/',
  requireRole('ADMIN', 'MANAGER'),
  validate({ body: createPromptSchema }),
  async (req, res, next) => {
    try {
      const { key, name, description, systemPrompt, userTemplate, activate } = req.body;
      const latest = await prisma.promptTemplate.findFirst({
        where: { key },
        orderBy: { version: 'desc' },
      });
      const nextVersion = latest ? latest.version + 1 : 1;

      const created = await prisma.$transaction(async (tx) => {
        if (activate) {
          await tx.promptTemplate.updateMany({
            where: { key, isActive: true },
            data: { isActive: false },
          });
        }
        return tx.promptTemplate.create({
          data: {
            key,
            name,
            description,
            version: nextVersion,
            systemPrompt,
            userTemplate,
            isActive: activate,
            createdBy: req.user.email,
          },
        });
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'CREATE_PROMPT_VERSION',
          resource: 'prompt',
          resourceId: created.id,
          details: { key, version: nextVersion, activate },
        },
      });

      res.status(201).json({ item: created });
    } catch (err) {
      next(err);
    }
  },
);

promptsRouter.post('/:id/activate', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const target = await prisma.promptTemplate.findUnique({ where: { id: req.params.id } });
    if (!target) throw new NotFoundError('Prompt template not found');

    const activated = await prisma.$transaction(async (tx) => {
      await tx.promptTemplate.updateMany({
        where: { key: target.key, isActive: true },
        data: { isActive: false },
      });
      return tx.promptTemplate.update({
        where: { id: target.id },
        data: { isActive: true },
      });
    });

    res.json({ item: activated });
  } catch (err) {
    next(err);
  }
});

promptsRouter.post(
  '/preview',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({
    body: z.object({
      merchantId: z.string().min(1),
      triggerId: z.string().min(1),
      customerId: z.string().nullable().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const merchant = await loadContextView('merchant', req.body.merchantId);
      if (!merchant) throw new NotFoundError('Merchant not found');
      const category = await loadContextView('category', merchant.category_slug);
      if (!category) throw new NotFoundError('Category not found for merchant');
      const trigger = await loadContextView('trigger', req.body.triggerId);
      if (!trigger) throw new NotFoundError('Trigger not found');
      const customer = req.body.customerId
        ? await loadContextView('customer', req.body.customerId)
        : null;

      const composed = await composerService.compose({
        category,
        merchant,
        trigger,
        customer,
        isPreview: true,
      });

      res.json({ preview: composed });
    } catch (err) {
      next(err);
    }
  },
);
