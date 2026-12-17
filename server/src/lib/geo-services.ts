import { nearestSegmentBearing, type LatLng } from './spatial.js';

const USER_AGENT = 'CurbSide/1.0 (accessibility student project)';
const TIMEOUT_MS = 4500;

async function fetchJson(url: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return res.json();
}

/** Tiny in-memory TTL cache (good enough for one Render instance). */
class TtlCache<T> {
  private store = new Map<string, { value: T; expires: number }>();
  constructor(private ttlMs: number, private max = 500) {}
  get(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }
  set(key: string, value: T): void {
    if (this.store.size >= this.max) this.store.delete(this.store.keys().next().value!);
    this.store.set(key, { value, expires: Date.now() + this.ttlMs });
  }
}

// ---------------------------------------------------------------- Geocoding (Photon)

export interface GeocodeResult {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  osmId: string | null;
}

const geocodeCache = new TtlCache<GeocodeResult[]>(60 * 60 * 1000);

export async function geocode(q: string, near?: LatLng, limit = 6): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({ q, limit: String(limit), lang: 'en' });
  if (near) {
    params.set('lat', near.lat.toFixed(3));
    params.set('lon', near.lng.toFixed(3));
  }
  const key = params.toString();
  const cached = geocodeCache.get(key);
  if (cached) return cached;

  const data = await fetchJson(`https://photon.komoot.io/api/?${key}`);
  const results: GeocodeResult[] = (data.features ?? []).map((f: any) => {
    const p = f.properties ?? {};
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const parts = [street, p.city ?? p.district ?? p.locality, p.state, p.postcode].filter(Boolean);
    const name = p.name ?? (street || p.city || 'Unnamed place');
    return {
      name,
      address: parts.join(', ') || name,
      latitude: f.geometry.coordinates[1],
      longitude: f.geometry.coordinates[0],
      osmId: p.osm_type && p.osm_id ? `${p.osm_type}${p.osm_id}` : null,
    };
  });
  geocodeCache.set(key, results);
  return results;
}

// ---------------------------------------------------------------- Street centerline

export type StreetSource = 'stored' | 'openrouteservice' | 'overpass' | 'osrm' | 'unavailable';

/**
 * Street axis via OpenRouteService: route on foot from the user to the destination
 * and take the bearing of the final segment, i.e. the street you arrive along.
 */
async function streetBearingFromOrs(user: LatLng, dest: LatLng): Promise<number | null> {
  const key = process.env.ORS_API_KEY;
  if (!key) return null;
  const params = new URLSearchParams({ start: `${user.lng},${user.lat}`, end: `${dest.lng},${dest.lat}` });
  const data = await fetchJson(`https://api.openrouteservice.org/v2/directions/foot-walking?${params}`, {
    headers: { Authorization: key },
  });
  const coords: [number, number][] = data.features?.[0]?.geometry?.coordinates ?? [];
  return nearestSegmentBearing(coords, dest)?.bearing ?? null;
}

/** Street axis via the nearest OpenStreetMap road centerline (Overpass API, no key needed). */
async function streetBearingFromOverpass(dest: LatLng): Promise<number | null> {
  const roads = 'primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|trunk';
  const query = `[out:json][timeout:5];way(around:40,${dest.lat},${dest.lng})[highway~"^(${roads})$"];out geom;`;
  let data: any = null;
  for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems']) {
    try {
      data = await fetchJson(`${host}/api/interpreter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ data: query }).toString(),
      });
      break;
    } catch (err) {
      console.warn(`Overpass (${host}) failed:`, (err as Error).message);
    }
  }
  if (!data) return null;
  let best: { bearing: number; distanceFt: number } | null = null;
  for (const way of data.elements ?? []) {
    const coords: [number, number][] = (way.geometry ?? []).map((g: any) => [g.lon, g.lat]);
    const seg = nearestSegmentBearing(coords, dest);
    if (seg && (!best || seg.distanceFt < best.distanceFt)) best = seg;
  }
  return best?.bearing ?? null;
}

/** Last resort, no key: the public OSRM demo router snaps to OSM road geometry. */
async function streetBearingFromOsrm(user: LatLng, dest: LatLng): Promise<number | null> {
  const data = await fetchJson(
    `https://router.project-osrm.org/route/v1/foot/${user.lng},${user.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`,
  );
  const coords: [number, number][] = data.routes?.[0]?.geometry?.coordinates ?? [];
  return nearestSegmentBearing(coords, dest)?.bearing ?? null;
}

/** Try ORS (if keyed), then the OSM centerline via Overpass, then OSRM. Never throws. */
export async function lookupStreetBearing(user: LatLng, dest: LatLng): Promise<{ bearing: number | null; source: StreetSource }> {
  const attempts: [StreetSource, () => Promise<number | null>][] = [
    ['openrouteservice', () => streetBearingFromOrs(user, dest)],
    ['overpass', () => streetBearingFromOverpass(dest)],
    ['osrm', () => streetBearingFromOsrm(user, dest)],
  ];
  for (const [source, attempt] of attempts) {
    try {
      const b = await attempt();
      if (b !== null) return { bearing: b, source };
    } catch (err) {
      console.warn(`${source} street lookup failed:`, (err as Error).message);
    }
  }
  return { bearing: null, source: 'unavailable' };
}
