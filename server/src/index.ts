import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { authRouter } from './routes/auth.js';
import { locationsRouter } from './routes/locations.js';
import { notesRouter } from './routes/notes.js';
import { meRouter } from './routes/me.js';
import { geocode } from './lib/geo-services.js';

dotenv.config();

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Add it to server/.env (or the Render environment).');
  process.exit(1);
}

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// Render / Vercel sit in front of us as reverse proxies (layered system).
app.set('trust proxy', 1);

// CLIENT_ORIGIN can be a comma-separated list, e.g. "https://curbside.vercel.app,http://localhost:5173".
// Trailing slashes and quotes are stripped, since browsers send the origin without them.
const allowed = process.env.CLIENT_ORIGIN?.split(',')
  .map((s) => s.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
  .filter(Boolean);
app.use(cors(allowed?.length ? { origin: allowed } : {}));
app.use(express.json({ limit: '50kb' }));

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/locations', locationsRouter);
app.use('/api/notes', notesRouter);
app.use('/api/me', meRouter);

// GET /api/geocode?q=&lat=&lng= — Photon proxy with an in-memory cache
app.get('/api/geocode', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 3) {
    res.status(400).json({ error: 'q must be at least 3 characters' });
    return;
  }
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const near = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat && req.query.lng ? { lat, lng } : undefined;
  try {
    const results = await geocode(q, near);
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(results);
  } catch (err) {
    console.warn('Geocode failed:', (err as Error).message);
    res.status(502).json({ error: 'Address search is unavailable right now' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Express 5 forwards rejected async handlers here.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: 'Malformed JSON body' });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`CurbSide API running on http://localhost:${PORT}`);
});
