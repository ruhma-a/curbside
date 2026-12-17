import { Router } from 'express';
import { StreetSide } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';

export const notesRouter = Router();

const SIDES = Object.values(StreetSide) as string[];

// PATCH /api/notes/:noteId — owner updates side or landmark text
notesRouter.patch('/:noteId', authenticateToken, async (req: AuthRequest, res) => {
  const { sideOfStreet, landmarkText } = req.body ?? {};
  const data: { sideOfStreet?: StreetSide; landmarkText?: string } = {};

  if (sideOfStreet !== undefined) {
    if (!SIDES.includes(sideOfStreet)) {
      res.status(400).json({ error: `sideOfStreet must be one of ${SIDES.join(', ')}` });
      return;
    }
    data.sideOfStreet = sideOfStreet as StreetSide;
  }
  if (landmarkText !== undefined) {
    const text = typeof landmarkText === 'string' ? landmarkText.trim() : '';
    if (!text || text.length > 500) {
      res.status(400).json({ error: 'landmarkText must be 1–500 characters' });
      return;
    }
    data.landmarkText = text;
  }
  if (Object.keys(data).length === 0) {
    res.status(400).json({ error: 'Provide sideOfStreet and/or landmarkText' });
    return;
  }

  const existing = await prisma.entranceNote.findUnique({ where: { id: req.params.noteId } });
  if (!existing) {
    res.status(404).json({ error: 'Note not found' });
    return;
  }
  if (existing.authorId !== req.user!.userId) {
    res.status(403).json({ error: 'You can only edit your own notes' });
    return;
  }

  const updated = await prisma.entranceNote.update({ where: { id: existing.id }, data });
  res.json(updated);
});

// DELETE /api/notes/:noteId — owner removes an outdated note
notesRouter.delete('/:noteId', authenticateToken, async (req: AuthRequest, res) => {
  const existing = await prisma.entranceNote.findUnique({ where: { id: req.params.noteId } });
  if (!existing) {
    res.status(404).json({ error: 'Note not found' });
    return;
  }
  if (existing.authorId !== req.user!.userId) {
    res.status(403).json({ error: 'You can only delete your own notes' });
    return;
  }
  await prisma.entranceNote.delete({ where: { id: existing.id } });
  res.status(204).send();
});
