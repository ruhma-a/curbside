import type { EntranceNote, GeocodeResult, Location, Orientation, StreetSide } from './types';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

const TOKEN_KEY = 'curbside.token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---- Cold-start detection: Render's free tier sleeps, so the first call can take ~30-60s.
const SLOW_MS = 3000;
let serverAwake = false;
type SlowListener = (state: 'waking' | 'awake') => void;
const slowListeners = new Set<SlowListener>();
export const onServerWake = (fn: SlowListener) => {
  slowListeners.add(fn);
  return () => void slowListeners.delete(fn);
};

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  /** Revalidate instead of trusting the HTTP cache (use after a mutation). */
  fresh?: boolean;
}

async function request<T>(path: string, { method = 'GET', body, auth = false, fresh = false }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let wokeUpSlowly = false;
  const timer = serverAwake
    ? undefined
    : setTimeout(() => {
        wokeUpSlowly = true;
        slowListeners.forEach((fn) => fn('waking'));
      }, SLOW_MS);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: fresh ? 'no-cache' : 'default',
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the CurbSide server. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
  if (!serverAwake) {
    serverAwake = true;
    if (wokeUpSlowly) slowListeners.forEach((fn) => fn('awake'));
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),

  register: (email: string, password: string) =>
    request<{ token: string; user: { id: string; email: string } }>('/api/auth/register', {
      method: 'POST',
      body: { email, password },
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: { id: string; email: string } }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    }),

  geocode: (q: string, near?: { lat: number; lng: number }) => {
    const p = new URLSearchParams({ q });
    if (near) {
      p.set('lat', String(near.lat));
      p.set('lng', String(near.lng));
    }
    return request<GeocodeResult[]>(`/api/geocode?${p}`);
  },

  listLocations: (q = '', fresh = false) =>
    request<Location[]>(`/api/locations${q ? `?q=${encodeURIComponent(q)}` : ''}`, { fresh }),
  myLocations: () => request<Location[]>('/api/me/locations', { auth: true }),
  removeMyLocation: (id: string) => request<void>(`/api/me/locations/${id}`, { method: 'DELETE', auth: true }),
  getLocation: (id: string, fresh = false) => request<Location>(`/api/locations/${id}`, { fresh }),
  saveLocation: (loc: { name: string; normalizedAddress: string; latitude: number; longitude: number }) =>
    request<Location>('/api/locations', { method: 'POST', body: loc, auth: true }),

  orientation: (id: string, lat: number, lng: number, heading: number | null) => {
    const p = new URLSearchParams({ lat: lat.toFixed(6), lng: lng.toFixed(6) });
    if (heading !== null) p.set('heading', heading.toFixed(0));
    return request<Orientation>(`/api/locations/${id}/orientation?${p}`);
  },

  createNote: (locationId: string, sideOfStreet: StreetSide, landmarkText: string) =>
    request<EntranceNote>(`/api/locations/${locationId}/notes`, {
      method: 'POST',
      body: { sideOfStreet, landmarkText },
      auth: true,
    }),
  updateNote: (noteId: string, patch: { sideOfStreet?: StreetSide; landmarkText?: string }) =>
    request<EntranceNote>(`/api/notes/${noteId}`, { method: 'PATCH', body: patch, auth: true }),
  deleteNote: (noteId: string) => request<void>(`/api/notes/${noteId}`, { method: 'DELETE', auth: true }),
};
