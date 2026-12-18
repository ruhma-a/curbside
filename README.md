# CurbSide

CurbSide is a free web app that helps blind and low-vision pedestrians find the entrance to a building during the last 50 feet of a trip.

Map apps usually stop at "You have arrived", which leaves you on the right block but not at the door. CurbSide picks up from there. It tells you, out loud, which side of the street the entrance is on compared with the way you are facing, how far away it is, and what other people have said about the entrance, such as steps, scaffolding, a recessed door, or a confusing neighboring storefront.

Open the app: [CurbSide on the web (curbside-lilac.vercel.app)](https://curbside-lilac.vercel.app)

CurbSide works alongside your usual navigation app, white cane, or guide dog. It does not replace them.

## Contents

- [What CurbSide does](#what-curbside-does)
- [Getting started](#getting-started)
- [Using CurbSide with a screen reader](#using-curbside-with-a-screen-reader)
- [Getting arrival guidance](#getting-arrival-guidance)
- [Entrance notes](#entrance-notes)
- [Privacy and your data](#privacy-and-your-data)
- [Limitations and safety](#limitations-and-safety)
- [Feedback](#feedback)
- [For developers](#for-developers)

## What CurbSide does

- **Spoken arrival guidance.** As you walk toward a destination, CurbSide speaks short updates such as "Keep going. Entrance is ahead on your left side, at 12 o'clock, 300 feet." When you are within about 30 feet, it says "Arriving" and reads the most recent entrance note for that place.
- **Side of the street.** CurbSide works out which side of the street the entrance is on, using your phone's compass, your GPS position, and the direction of the street from OpenStreetMap map data.
- **Clock directions and distances in feet.** 12 o'clock is straight ahead, 3 o'clock is directly to your right, and 9 o'clock is directly to your left.
- **Entrance notes.** Short descriptions written by other users, for example: "Recessed glass door between a pharmacy and a bank. Two steps up; ramp on the left."
- **My places.** A private list of places you have looked up, so you can return to them quickly.

## Getting started

### What you need

- A smartphone with GPS and a compass. Most iPhones and Android phones have both.
- Safari on iPhone or Chrome on Android.
- An internet connection.

You do not need an account to search, browse community places, or get guidance to them. You need a free account to open a new address, keep a My places list, or write entrance notes.

### Add CurbSide to your home screen

Adding CurbSide to your home screen makes it open full screen, like an app.

- **iPhone (Safari):** open the CurbSide link, activate the Share button, then choose "Add to Home Screen".
- **Android (Chrome):** open the CurbSide link, open the browser menu (the "More options" button), then choose "Install app" or "Add to Home screen".

### First launch can be slow

CurbSide runs on free hosting that goes to sleep when nobody has used it for a while. The first time you open it after a break, it can take up to a minute to respond. The app announces "Waking up server" when this happens. After that, it responds normally.

### Creating an account

Activate "Sign in" at the top of the screen, then "New here? Create an account". You need an email address and a password of at least 8 characters. There is no email confirmation step.

## Using CurbSide with a screen reader

CurbSide is designed to work with VoiceOver on iPhone and TalkBack on Android.

- **Layout.** Every screen starts with a level 1 heading, and each section has a level 2 heading, so you can move through the page by headings.
- **Skip link.** A "Skip to main content" link is the first item on every page.
- **Focus.** When you open a new screen, focus moves to its main heading.
- **Controls.** All buttons and form fields have text labels, and the buttons are large touch targets.
- **High contrast.** The app uses high-contrast colors: yellow and white on black, or dark blue and black on white if your phone is set to light mode.

### Spoken alerts and your screen reader

The "Spoken alerts" button at the top of every screen controls how guidance is spoken.

- **Spoken alerts: On** (the default). CurbSide speaks guidance in its own voice using your phone's text-to-speech.
- **Spoken alerts: Off.** CurbSide stays silent and sends guidance to your screen reader instead, so VoiceOver or TalkBack reads it in your usual voice and speed.

If you use a screen reader, try turning Spoken alerts off. This prevents two voices from talking at the same time. The setting is remembered on your phone.

## Getting arrival guidance

1. **Choose a destination.**
   - In "Find an address", type an address or place name in the "Address or place name" field and activate "Search". Then activate "Open destination" on the right result.
   - Or choose a place from "My places" or "Community destinations".
2. On the destination screen, activate **Start guidance**.
3. When your phone asks for permission to use your location, allow it.
4. **On iPhone**, an "Allow compass" button appears. Activate it and allow motion and orientation access. Without the compass, CurbSide can only use the direction you are walking, which is less reliable when you are standing still.
5. **Hold your phone flat in front of you, with the top pointing the way you are walking.**
6. Walk. CurbSide speaks when something changes: the side of the entrance, or how far away it is (300, 200, 100, 50 and 30 feet). If nothing changes, it repeats the direction about every 20 seconds.
7. Activate **Repeat direction** at any time to hear the latest direction again.
8. Activate **Stop guidance** when you are done.

### What the guidance phrases mean

- **"Keep going. Entrance is ahead on your left side."** The entrance is further along the street, on the left-hand side as you walk.
- **"Entrance is on your right, at 3 o'clock."** The entrance is beside you, to the right.
- **"Entrance is straight ahead."** Keep walking in the same direction.
- **"Entrance is behind you. Turn around."** You have walked past it.
- **"Arriving."** You are within about 30 feet. This is followed by the most recent entrance note, if there is one.

To keep the voice calm, CurbSide waits at least 4 seconds between updates. Before announcing that the entrance has switched sides, it also waits until the new side is confirmed twice in a row. Small wobbles in GPS or the compass therefore do not cause a stream of changing directions.

### Practicing without walking

On any destination screen, "Demo: simulate walk" plays a simulated approach to the entrance from about 360 feet away, with all the spoken updates. It is a safe way to learn what the guidance sounds like before you use it on the street.

## Entrance notes

Entrance notes describe what the entrance is like, so the next person knows what to expect. Good notes mention:

- what is next to the door, such as a bank, a newsstand, or subway stairs
- steps, ramps, and automatic or heavy doors
- scaffolding, construction, or anything that blocks the path
- which side of the street the entrance is on as you walk toward it

To add a note, open a destination and go to the "Add an entrance note" section. Choose "Left", "Right" or "Not sure" for the side of the street, type your description (up to 500 characters), and activate "Add note".

You can edit or delete your own notes with the "Edit" and "Delete" buttons under each note. You cannot change other people's notes. Notes you wrote are labeled "Your note"; notes by others are labeled "Community note".

## Privacy and your data

- **Looking up an address does not make it public.** When you open a new address, it is saved only to your private "My places" list, which nobody else can see. You can remove a place at any time with its "Remove" button. If nobody else has saved that place and it has no notes, removing it deletes the address from CurbSide completely.
- **Entrance notes are public.** Adding a note shares that place in the public "Community destinations" list. Please do not add notes to private homes.
- **Your email address is never shown to other users.** Notes show only whether they are yours or from the community.
- **Your password is never stored as typed.** Only a scrambled version (a bcrypt hash) is kept.
- **Your location is not stored.** While guidance is running, your position and compass heading are sent to the CurbSide server to work out directions, and are not saved. The first time anyone gets guidance to a place, its position, plus your position for one of the lookups, may be sent to a free map service (OpenRouteService, OpenStreetMap's Overpass, or OSRM) to find the direction of the street.
- **Address searches** are sent to Photon, an OpenStreetMap search service, together with your approximate area (to roughly the nearest few hundred feet) so nearby results come first.
- There is currently no way to delete your account from inside the app.

## Limitations and safety

- **GPS is often only accurate to 15 to 30 feet**, and less accurate near tall buildings. Treat distances as estimates. The app shows the current GPS accuracy on screen.
- **Compasses are thrown off by magnets and metal**, such as phone cases with magnets, cars, and metal railings. If directions seem wrong, hold the phone flat away from metal, or move it in a figure-eight to recalibrate.
- **The side of the street depends on the direction you are facing.** If you are turned across the street, CurbSide falls back to plain clock directions.
- **CurbSide does not give turn-by-turn directions, and does not work indoors.** Use your regular navigation app to reach the block first.
- **Entrance notes are written by users** and can be out of date.
- **Distances are in feet and speech is in US English.**
- Always rely on your own mobility skills, your cane or guide dog, and traffic sounds. Never use CurbSide to decide when to cross a street.

## Feedback

Problems and suggestions are welcome. You can [report an issue on GitHub](https://github.com/ruhma-a/curbside/issues). Feedback from screen reader users is especially helpful.

CurbSide was built as a final project for CSCI 39548. Map data comes from OpenStreetMap contributors.

---

## For developers

CurbSide has two parts:

- `client/client/`: the web app. React, TypeScript and Vite, built as an installable progressive web app (PWA). Hosted on Vercel.
- `server/`: the REST API. Node, Express and TypeScript, using Prisma 6 with Neon PostgreSQL. Hosted on Render.

### Run locally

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

### REST API

| Method | Route | Auth | Notes |
|---|---|---|---|
| GET | `/api/health` | none | `Cache-Control: no-store` |
| POST | `/api/auth/register`, `/api/auth/login` | none | Returns a 7-day JWT |
| GET | `/api/geocode?q=&lat=&lng=` | none | Photon proxy with an in-memory cache; `public, max-age=3600` |
| GET | `/api/locations?q=` | none | Places with at least one note; `public, max-age=60` |
| GET | `/api/locations/:id` | none | `public, max-age=300` |
| GET | `/api/locations/:id/notes` | none | `public, max-age=60` |
| POST | `/api/locations` | JWT | Upserts by `normalizedAddress` and adds the place to the caller's My places |
| GET | `/api/me/locations` | JWT | The caller's private saved places; `private, no-store` |
| DELETE | `/api/me/locations/:id` | JWT | Removes from My places; deletes the place if it has no notes and no other savers |
| POST | `/api/locations/:id/notes` | JWT | Creates a note |
| PATCH | `/api/notes/:noteId` | JWT, owner only | Updates a note |
| DELETE | `/api/notes/:noteId` | JWT, owner only | Returns 204 |
| GET | `/api/locations/:id/orientation?lat=&lng=&heading=` | none | `no-store` |

Protected routes expect an `Authorization: Bearer <token>` header. The server keeps no sessions.

### How orientation works

1. **Street axis.** The API uses the location's stored `streetBearing`. If there is none, it tries OpenRouteService foot routing (when `ORS_API_KEY` is set), then the nearest OSM road centerline from Overpass, then the public OSRM router. It takes the bearing of the route segment nearest the destination and caches it on the `Location`.
2. **Side.** The street axis is oriented to match the user's heading. The 2D cross product of the street direction and the user-to-destination vector gives the side: negative is RIGHT, positive is LEFT. The dot product gives AHEAD or BEHIND. With no street axis, or when the user faces across the street, it falls back to the relative bearing.
3. The response includes the distance in feet (Turf.js), a clock-face direction, and a ready-to-speak `instruction`.

The client requests a new orientation after the user moves 10 feet or turns 15 degrees, at most once every 1.5 seconds. It smooths the compass with a circular moving average. It speaks only when the side or the distance bucket changes, at least 4 seconds apart, and needs two matching readings before announcing a new side.

### Deploy ($0)

1. Push to GitHub. `.env` files are ignored by git.
2. **Render:** create a Web Service with root directory `server`.
   - Build command: `npm install --include=dev && npx prisma generate && npx prisma migrate deploy && npm run build`
   - Start command: `npm start`
   - Environment: `DATABASE_URL`, `JWT_SECRET`, `ORS_API_KEY` (optional), and `CLIENT_ORIGIN` set to the Vercel URL
   - Turn on Auto-Deploy so each push redeploys.
3. **Vercel:** create a project with root directory `client/client` (framework: Vite).
   - Environment: `VITE_API_URL` set to the Render URL
