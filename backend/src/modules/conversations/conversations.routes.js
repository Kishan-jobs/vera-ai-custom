import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { processReply } from './reply.service.js';

export const conversationsRouter = Router();
conversationsRouter.use(authenticate);

conversationsRouter.get('/', async (req, res, next) => {
  try {
    const { status = '', search = '' } = req.query;
    const where = {};
    if (status) where.status = String(status);
    if (search) {
      const q = String(search);
      where.OR = [
        { conversationId: { contains: q, mode: 'insensitive' } },
        { merchantExternalId: { contains: q, mode: 'insensitive' } },
        { triggerKind: { contains: q, mode: 'insensitive' } },
      ];
    }

    const items = await prisma.conversation.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { messages: true } },
      },
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.get('/:conversationId', async (req, res, next) => {
  try {
    const conv = await prisma.conversation.findUnique({
      where: { conversationId: req.params.conversationId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conv) throw new NotFoundError('Conversation not found');

    const merchant = conv.merchantExternalId
      ? await prisma.merchant.findUnique({ where: { externalId: conv.merchantExternalId } })
      : null;

    res.json({ item: conv, merchant });
  } catch (err) {
    next(err);
  }
});

conversationsRouter.post(
  '/:conversationId/reply',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({
    body: z.object({
      message: z.string().min(1),
      fromRole: z.enum(['merchant', 'customer']).default('merchant'),
    }),
  }),
  async (req, res, next) => {
    try {
      const conv = await prisma.conversation.findUnique({
        where: { conversationId: req.params.conversationId },
      });
      if (!conv) throw new NotFoundError('Conversation not found');

      const result = await processReply({
        conversation_id: conv.conversationId,
        merchant_id: conv.merchantExternalId,
        customer_id: conv.customerExternalId,
        from_role: req.body.fromRole,
        message: req.body.message,
        turn_number: conv.turnNumber + 1,
      });

      const updated = await prisma.conversation.findUnique({
        where: { conversationId: conv.conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      res.json({ replyResult: result, conversation: updated });
    } catch (err) {
      next(err);
    }
  },
);

conversationsRouter.patch(
  '/:conversationId/status',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({
    body: z.object({
      status: z.enum(['ACTIVE', 'WAITING', 'ENDED']),
    }),
  }),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const updated = await prisma.conversation.update({
        where: { conversationId: req.params.conversationId },
        data: { status, isActive: status !== 'ENDED' },
      });
      res.json({ item: updated });
    } catch (err) {
      next(err);
    }
  },
);
