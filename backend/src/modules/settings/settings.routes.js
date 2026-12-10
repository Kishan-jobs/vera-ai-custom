import { Router } from 'express';
import { z } from 'zod';
import { seedDemoDataset } from '../../../prisma/seed.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

export const settingsRouter = Router();
settingsRouter.use(authenticate);

settingsRouter.get('/', async (_req, res, next) => {
  try {
    const rows = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    const sanitized = rows.map((row) => {
      if (row.key === 'ai_config' && row.value && typeof row.value === 'object') {
        const { encryptedApiKey: _removed, ...rest } = row.value;
        return { ...row, value: rest };
      }
      return row;
    });
    res.json({ items: sanitized });
  } catch (err) {
    next(err);
  }
});

settingsRouter.put(
  '/:key',
  requireRole('ADMIN', 'MANAGER'),
  validate({
    body: z.object({
      value: z.record(z.any()),
    }),
  }),
  async (req, res, next) => {
    try {
      const { key } = req.params;
      const updated = await prisma.systemSetting.upsert({
        where: { key },
        update: { value: req.body.value, updatedBy: req.user.email },
        create: { key, value: req.body.value, updatedBy: req.user.email },
      });
      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'UPDATE_SETTING',
          resource: 'system_setting',
          resourceId: key,
        },
      });
      res.json({ item: updated });
    } catch (err) {
      next(err);
    }
  },
);

settingsRouter.get('/audit-logs', requireRole('ADMIN', 'MANAGER'), async (_req, res, next) => {
  try {
    const items = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/demo-data/seed', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await seedDemoDataset();
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'SEED_DEMO_DATA',
        resource: 'demo_data',
      },
    });
    res.json({ status: 'seeded', message: 'Demo dataset populated.' });
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/demo-data/clear', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.$transaction([
      prisma.message.deleteMany({ where: { conversation: { isDemo: true } } }),
      prisma.conversation.deleteMany({ where: { isDemo: true } }),
      prisma.trigger.deleteMany({ where: { isDemo: true } }),
      prisma.customer.deleteMany({ where: { isDemo: true } }),
      prisma.merchant.deleteMany({ where: { isDemo: true } }),
      prisma.category.deleteMany({ where: { isDemo: true } }),
      prisma.aiExecutionLog.deleteMany({ where: { isDemo: true } }),
    ]);
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'CLEAR_DEMO_DATA',
        resource: 'demo_data',
      },
    });
    res.json({ status: 'cleared', message: 'Demo records removed; live records preserved.' });
  } catch (err) {
    next(err);
  }
});
