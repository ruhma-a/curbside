# CurbSide

Audio-first "last 50 feet" navigation companion. CurbSide tells blind and low-vision pedestrians **which side of the street** an entrance is on, relative to the way they're facing. It also stores crowdsourced **Entrance Notes** (recessed doors, scaffolding, steps, neighbouring storefronts).

- `client/client/`: React + TypeScript + Vite PWA (deploy to Vercel)
- `server/`: Node + Express + TypeScript REST API with Prisma 6 and Neon PostgreSQL (deploy to Render)

## Run locally

```powershell
# API (http://localhost:4000)
cd server
npm install
npx prisma migrate dev     # first time only
npm run db:seed            # sample data; demo login: demo@curbside.test / curbside-demo
npm run dev

# Client (http://localhost:5173), in a second terminal
cd client/client
npm install
npm run dev
```

The client reads `VITE_API_URL` (default `http://localhost:4000`); see `client/client/.env.example`.
The server reads `server/.env`; see `server/.env.example`.

**Testing guidance on a desktop:** open a destination and press **Demo: simulate walk**. It walks a fake position along the street toward the door, adds compass jitter, and speaks the guidance.

## REST API

| Method | Route | Auth | Cache-Control |
|---|---|---|---|
| GET | `/api/health` | – | `no-store` |
| POST | `/api/auth/register`, `/api/auth/login` | – | – |
| GET | `/api/geocode?q=&lat=&lng=` | – | `public, max-age=3600` (Photon proxy plus in-memory cache) |
| GET | `/api/locations?q=` | – | `public, max-age=60`; only places with at least one note |
| GET | `/api/locations/:id` | – | `public, max-age=300` |
| GET | `/api/locations/:id/notes` | – | `public, max-age=60` |
| POST | `/api/locations` | JWT | upsert by `normalizedAddress`, adds it to the caller's My places |
| GET | `/api/me/locations` | JWT | `private, no-store`; the caller's private saved places |
| DELETE | `/api/me/locations/:id` | JWT | remove from My places (deletes the place if it has no notes and no other savers) |
| POST | `/api/locations/:id/notes` | JWT | create note |
| PATCH | `/api/notes/:noteId` | JWT (owner) | update note |
| DELETE | `/api/notes/:noteId` | JWT (owner) | 204 |
| GET | `/api/locations/:id/orientation?lat=&lng=&heading=` | – | `no-store` |

### How orientation works

1. **Street axis.** The API uses the location's stored `streetBearing`. If none is stored, it tries three sources in order: OpenRouteService foot routing (when `ORS_API_KEY` is set), the nearest OSM road centerline from Overpass, and the public OSRM router. It takes the bearing of the segment nearest the destination and caches it on the `Location`.
2. **Side.** The API points the street axis in the direction the user faces, then takes the 2D cross product of *street direction × (user → destination)*. A negative result means RIGHT and a positive one means LEFT; the dot product gives AHEAD or BEHIND. If there's no street axis, or the user faces across the street, it falls back to the relative bearing.
3. The response includes the distance in feet (Turf.js), a clock-face direction, and a ready-to-speak `instruction`.

The client limits requests to one per 10 ft moved or 15° turned (with a 1.5 s minimum gap). It smooths compass readings with a circular moving average. It only speaks when the side or distance bucket changes, with 4 s between utterances and a two-reading hysteresis before announcing a new side, so the app doesn't keep talking over itself.

### Privacy: My places vs. community destinations

Opening a search result saves it to the user's private **My places** list (`SavedLocation` table). A place only appears in the public **Community destinations** list once someone adds an entrance note, so looking up a home address never publishes it.

## Deploy ($0)

1. Push to GitHub (`.env` is gitignored).
2. **Render** → New Web Service → root directory `server`
   - Build: `npm install --include=dev && npx prisma generate && npx prisma migrate deploy && npm run build`
   - Start: `npm start`
   - Env: `DATABASE_URL`, `JWT_SECRET`, `ORS_API_KEY` (optional), `CLIENT_ORIGIN=https://<your-app>.vercel.app`
3. **Vercel** → New Project → root directory `client/client`, framework Vite
   - Env: `VITE_API_URL=https://<your-service>.onrender.com`
4. Open the Vercel URL on your phone, then use **Add to Home Screen**. The compass and location need HTTPS, which both hosts provide.
