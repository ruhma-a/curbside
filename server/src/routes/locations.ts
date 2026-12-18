import { Router } from 'express';
import { StreetSide } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, type AuthRequest } from '../middleware/auth.js';
import { computeOrientation, streetAxis } from '../lib/spatial.js';
import { lookupStreetBearing, type StreetSource } from '../lib/geo-services.js';

export const locationsRouter = Router();

const SIDES = Object.values(StreetSide) as string[];
const MAX_NOTE_LENGTH = 500;

const num = (v: unknown): number | null => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const validLat = (n: number | null): n is number => n !== null && n >= -90 && n <= 90;
const validLng = (n: number | null): n is number => n !== null && n >= -180 && n <= 180;

/** Notes as returned to clients: no author emails leak into public reads. */
const noteSelect = {
  id: true,
  sideOfStreet: true,
  landmarkText: true,
  locationId: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
} as const;

// GET /api/locations?q=  — public community list.
// Only places with at least one entrance note are listed, so a place someone merely
// opened (e.g. their home) stays in their private "My places" list instead.
locationsRouter.get('/', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const locations = await prisma.location.findMany({
    where: {
      notes: { some: {} },
      ...(q && {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { normalizedAddress: { contains: q, mode: 'insensitive' } },
        ],
      }),
    },
    include: { notes: { select: noteSelect, orderBy: { updatedAt: 'desc' } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.set('Cache-Control', 'public, max-age=60');
  res.json(locations);
});

// GET /api/locations/:id — one location with its entrance notes
locationsRouter.get('/:id', async (req, res) => {
  const location = await prisma.location.findUnique({
    where: { id: req.params.id },
    include: { notes: { select: noteSelect, orderBy: { updatedAt: 'desc' } } },
  });
  if (!location) {
    res.status(404).json({ error: 'Location not found' });
    return;
  }
  res.set('Cache-Control', 'public, max-age=300');
  res.json(location);
});

// GET /api/locations/:id/notes — just the notes collection
locationsRouter.get('/:id/notes', async (req, res) => {
  const location = await prisma.location.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!location) {
    res.status(404).json({ error: 'Location not found' });
    return;
  }
  const notes = await prisma.entranceNote.findMany({
    where: { locationId: req.params.id },
    select: noteSelect,
    orderBy: { updatedAt: 'desc' },
  });
  res.set('Cache-Control', 'public, max-age=60');
  res.json(notes);
});

// POST /api/locations — upsert a destination by normalizedAddress and add it to the caller's My places
locationsRouter.post('/', authenticateToken, async (req: AuthRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const normalizedAddress =
    typeof req.body?.normalizedAddress === 'string' ? req.body.normalizedAddress.trim().toLowerCase() : '';
  const latitude = num(req.body?.latitude);
  const longitude = num(req.body?.longitude);
  const streetBearing = num(req.body?.streetBearing);

  if (!name || !normalizedAddress || !validLat(latitude) || !validLng(longitude)) {
    res.status(400).json({ error: 'name, normalizedAddress, and a valid latitude/longitude are required' });
    return;
  }

  const data = { name, latitude, longitude, streetBearing: streetBearing === null ? null : streetAxis(streetBearing) };
  const userId = req.user!.userId;
  const location = await prisma.location.upsert({
    where: { normalizedAddress },
    // An existing place is shared, so one user saving it must not rename or move it for everyone.
    update: {},
    create: { ...data, normalizedAddress },
    include: { notes: { select: noteSelect } },
  });
  await prisma.savedLocation.upsert({
    where: { userId_locationId: { userId, locationId: location.id } },
    update: {},
    create: { userId, locationId: location.id },
  });
  res.status(201).json(location);
});

// POST /api/locations/:id/notes — add an entrance note
locationsRouter.post('/:id/notes', authenticateToken, async (req: AuthRequest, res) => {
  const landmarkText = typeof req.body?.landmarkText === 'string' ? req.body.landmarkText.trim() : '';
  const sideOfStreet = req.body?.sideOfStreet ?? 'UNKNOWN';
  if (!landmarkText || landmarkText.length > MAX_NOTE_LENGTH) {
    res.status(400).json({ error: `landmarkText is required (max ${MAX_NOTE_LENGTH} characters)` });
    return;
  }
  if (!SIDES.includes(sideOfStreet)) {
    res.status(400).json({ error: `sideOfStreet must be one of ${SIDES.join(', ')}` });
    return;
  }
  const location = await prisma.location.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!location) {
    res.status(404).json({ error: 'Location not found' });
    return;
  }

  const note = await prisma.entranceNote.create({
    data: {
      locationId: location.id,
      authorId: req.user!.userId,
      sideOfStreet: sideOfStreet as StreetSide,
      landmarkText,
    },
    select: noteSelect,
  });
  res.status(201).json(note);
});

// GET /api/locations/:id/orientation?lat=&lng=&heading=
locationsRouter.get('/:id/orientation', async (req, res) => {
  const lat = num(req.query.lat);
  const lng = num(req.query.lng);
  const heading = num(req.query.heading);
  if (!validLat(lat) || !validLng(lng)) {
    res.status(400).json({ error: 'lat and lng query parameters are required' });
    return;
  }

  const location = await prisma.location.findUnique({
    where: { id: req.params.id },
    include: { notes: { select: noteSelect, orderBy: { updatedAt: 'desc' }, take: 3 } },
  });
  if (!location) {
    res.status(404).json({ error: 'Location not found' });
    return;
  }

  let streetBearing = location.streetBearing;
  let streetSource: StreetSource = 'stored';
  if (streetBearing === null) {
    const user = { lat, lng };
    const dest = { lat: location.latitude, lng: location.longitude };
    const found = await lookupStreetBearing(user, dest);
    streetSource = found.source;
    if (found.bearing !== null) {
      streetBearing = streetAxis(found.bearing);
      // Cache the centerline axis so later requests skip the external lookup.
      await prisma.location.update({ where: { id: location.id }, data: { streetBearing } });
    }
  }

  const result = computeOrientation({
    user: { lat, lng },
    destination: { lat: location.latitude, lng: location.longitude },
    heading,
    streetBearing,
  });

  // Position-specific, so never cache it anywhere.
  res.set('Cache-Control', 'no-store');
  res.json({
    location: { id: location.id, name: location.name },
    streetBearing: streetBearing === null ? null : Math.round(streetBearing),
    streetSource,
    ...result,
    notes: location.notes,
  });
});
