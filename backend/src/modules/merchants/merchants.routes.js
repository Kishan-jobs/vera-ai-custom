import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { pushVersionedContext } from '../ingestion/context.service.js';

export const merchantsRouter = Router();
merchantsRouter.use(authenticate);

const merchantBodySchema = z.object({
  externalId: z.string().min(2).optional(),
  name: z.string().min(2),
  ownerFirstName: z.string().optional().default(''),
  categorySlug: z.string().min(1),
  locality: z.string().optional().default(''),
  city: z.string().optional().default(''),
  verified: z.boolean().optional().default(false),
  languages: z.array(z.string()).optional().default(['en']),
  offers: z.array(z.record(z.any())).optional().default([]),
  signals: z.array(z.string()).optional().default([]),
  performance: z.record(z.any()).optional().default({}),
  subscription: z.record(z.any()).optional().default({}),
  status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']).optional().default('ACTIVE'),
});

merchantsRouter.get('/categories', async (_req, res, next) => {
  try {
    const items = await prisma.category.findMany({ orderBy: { slug: 'asc' } });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.get('/customers', async (req, res, next) => {
  try {
    const merchantId = req.query.merchantId ? String(req.query.merchantId) : undefined;
    const items = await prisma.customer.findMany({
      where: merchantId ? { merchantExternalId: merchantId } : {},
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.post('/categories', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    const schema = z.object({
      slug: z.string().min(2),
      name: z.string().min(2),
      voiceTone: z.string().default('peer_clinical'),
      vocabTaboo: z.array(z.string()).default([]),
      offerCatalog: z.array(z.record(z.any())).default([]),
      peerStats: z.record(z.any()).default({}),
      digest: z.array(z.record(z.any())).default([]),
    });
    const data = schema.parse(req.body);
    const existing = await prisma.category.findUnique({ where: { slug: data.slug } });
    const nextVersion = existing ? existing.version + 1 : 1;

    await pushVersionedContext({
      scope: 'category',
      context_id: data.slug,
      version: nextVersion,
      payload: {
        slug: data.slug,
        name: data.name,
        voice: { tone: data.voiceTone, vocab_taboo: data.vocabTaboo },
        offer_catalog: data.offerCatalog,
        peer_stats: data.peerStats,
        digest: data.digest,
      },
      isDemo: false,
    });

    const item = await prisma.category.findUnique({ where: { slug: data.slug } });
    res.status(existing ? 200 : 201).json({ item });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.get('/', async (req, res, next) => {
  try {
    const { search = '', category = '', source = '' } = req.query;
    const where = {};
    if (category) where.categorySlug = String(category);
    if (source === 'demo') where.isDemo = true;
    if (source === 'live') where.isDemo = false;
    if (search) {
      const q = String(search);
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { ownerFirstName: { contains: q, mode: 'insensitive' } },
        { externalId: { contains: q, mode: 'insensitive' } },
        { city: { contains: q, mode: 'insensitive' } },
      ];
    }

    const items = await prisma.merchant.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.get('/:externalId', async (req, res, next) => {
  try {
    const merchant = await prisma.merchant.findUnique({
      where: { externalId: req.params.externalId },
    });
    if (!merchant) throw new NotFoundError('Merchant not found');

    const [triggers, conversations, customers] = await Promise.all([
      prisma.trigger.findMany({
        where: { merchantExternalId: merchant.externalId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.conversation.findMany({
        where: { merchantExternalId: merchant.externalId },
        orderBy: { updatedAt: 'desc' },
        include: { _count: { select: { messages: true } } },
      }),
      prisma.customer.findMany({
        where: { merchantExternalId: merchant.externalId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({ item: merchant, triggers, conversations, customers });
  } catch (err) {
    next(err);
  }
});

merchantsRouter.post(
  '/',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({ body: merchantBodySchema }),
  async (req, res, next) => {
    try {
      const b = req.body;
      const externalId =
        b.externalId || `merch_${b.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}_${Date.now().toString().slice(-4)}`;

      const payload = {
        category_slug: b.categorySlug,
        identity: {
          name: b.name,
          owner_first_name: b.ownerFirstName,
          locality: b.locality,
          city: b.city,
          verified: b.verified,
          languages: b.languages,
        },
        offers: b.offers,
        signals: b.signals,
        performance: b.performance,
        subscription: b.subscription,
      };

      await pushVersionedContext({
        scope: 'merchant',
        context_id: externalId,
        version: 1,
        payload,
        isDemo: false,
      });

      const created = await prisma.merchant.update({
        where: { externalId },
        data: { status: b.status, isDemo: false },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'CREATE_MERCHANT',
          resource: 'merchant',
          resourceId: externalId,
        },
      });

      res.status(201).json({ item: created });
    } catch (err) {
      next(err);
    }
  },
);

merchantsRouter.patch(
  '/:externalId',
  requireRole('ADMIN', 'MANAGER', 'OPERATOR'),
  validate({ body: merchantBodySchema.partial() }),
  async (req, res, next) => {
    try {
      const { externalId } = req.params;
      const existing = await prisma.merchant.findUnique({ where: { externalId } });
      if (!existing) throw new NotFoundError('Merchant not found');

      const b = req.body;
      const nextRaw = {
        ...(existing.rawPayload && typeof existing.rawPayload === 'object' ? existing.rawPayload : {}),
        category_slug: b.categorySlug ?? existing.categorySlug,
        identity: {
          name: b.name ?? existing.name,
          owner_first_name: b.ownerFirstName ?? existing.ownerFirstName,
          locality: b.locality ?? existing.locality,
          city: b.city ?? existing.city,
          verified: b.verified ?? existing.verified,
          languages: b.languages ?? existing.languages,
        },
        offers: b.offers ?? existing.offers,
        signals: b.signals ?? existing.signals,
        performance: b.performance ?? existing.performance,
        subscription: b.subscription ?? existing.subscription,
      };

      const updated = await prisma.merchant.update({
        where: { externalId },
        data: {
          version: existing.version + 1,
          name: b.name ?? existing.name,
          ownerFirstName: b.ownerFirstName ?? existing.ownerFirstName,
          categorySlug: b.categorySlug ?? existing.categorySlug,
          locality: b.locality ?? existing.locality,
          city: b.city ?? existing.city,
          verified: b.verified ?? existing.verified,
          languages: b.languages ?? existing.languages,
          offers: b.offers ?? existing.offers,
          signals: b.signals ?? existing.signals,
          performance: b.performance ?? existing.performance,
          subscription: b.subscription ?? existing.subscription,
          status: b.status ?? existing.status,
          rawPayload: nextRaw,
        },
      });

      res.json({ item: updated });
    } catch (err) {
      next(err);
    }
  },
);

merchantsRouter.delete('/:externalId', requireRole('ADMIN', 'MANAGER'), async (req, res, next) => {
  try {
    await prisma.merchant.delete({ where: { externalId: req.params.externalId } });
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'DELETE_MERCHANT',
        resource: 'merchant',
        resourceId: req.params.externalId,
      },
    });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
