import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

export const usersRouter = Router();
usersRouter.use(authenticate);

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(8),
  role: z.enum(['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER']).default('OPERATOR'),
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

usersRouter.get('/', requireRole('ADMIN', 'MANAGER'), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    res.json({ items: users });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/', requireRole('ADMIN'), validate({ body: createUserSchema }), async (req, res, next) => {
  try {
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: req.body.email.toLowerCase(),
        name: req.body.name,
        passwordHash,
        role: req.body.role,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'CREATE_USER',
        resource: 'user',
        resourceId: user.id,
        details: { email: user.email, role: user.role },
      },
    });
    res.status(201).json({ item: user });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:id', requireRole('ADMIN'), validate({ body: updateUserSchema }), async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('User not found');

    if (id === req.user.id && req.body.isActive === false) {
      throw new BadRequestError('You cannot deactivate your own active admin session');
    }

    const updateData = {};
    if (req.body.name !== undefined) updateData.name = req.body.name;
    if (req.body.role !== undefined) updateData.role = req.body.role;
    if (req.body.isActive !== undefined) updateData.isActive = req.body.isActive;
    if (req.body.password) updateData.passwordHash = await bcrypt.hash(req.body.password, 10);

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'UPDATE_USER',
        resource: 'user',
        resourceId: id,
        details: { updatedFields: Object.keys(updateData) },
      },
    });

    res.json({ item: updated });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      throw new BadRequestError('You cannot delete your own account');
    }
    await prisma.user.delete({ where: { id } });
    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'DELETE_USER',
        resource: 'user',
        resourceId: id,
      },
    });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
