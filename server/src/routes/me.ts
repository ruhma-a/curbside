import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';

/** The signed-in user's private data. Never cached by shared caches. */
export const meRouter = Router();
meRouter.use(authenticateToken);
meRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

const noteSelect = {
  id: true,
  sideOfStreet: true,
  landmarkText: true,
  locationId: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
} as const;

// GET /api/me/locations — my private saved places, newest first
meRouter.get('/locations', async (req: AuthRequest, res) => {
  const saved = await prisma.savedLocation.findMany({
    where: { userId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
    include: { location: { include: { notes: { select: noteSelect, orderBy: { updatedAt: 'desc' } } } } },
  });
  res.json(saved.map((s) => ({ ...s.location, savedAt: s.createdAt })));
});

// DELETE /api/me/locations/:id — remove a place from My places
meRouter.delete('/locations/:id', async (req: AuthRequest, res) => {
  const userId = req.user!.userId;
  const locationId = req.params.id!;
  const removed = await prisma.savedLocation.deleteMany({ where: { userId, locationId } });
  if (removed.count === 0) {
    res.status(404).json({ error: 'That place is not in your list' });
    return;
  }
  // If nobody else saved it and it has no notes, nothing public refers to it: delete the address entirely.
  await prisma.location.deleteMany({
    where: { id: locationId, notes: { none: {} }, savedBy: { none: {} } },
  });
  res.status(204).send();
});
