import { bearing, distance, lineString, nearestPointOnLine, point } from '@turf/turf';

export type RelativeSide = 'LEFT' | 'RIGHT' | 'AHEAD' | 'BEHIND' | 'UNKNOWN';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Normalize any angle to [0, 360). */
export const norm360 = (deg: number): number => ((deg % 360) + 360) % 360;

/** Normalize any angle to (-180, 180]. Positive = clockwise (to the right). */
export const norm180 = (deg: number): number => {
  const a = norm360(deg);
  return a > 180 ? a - 360 : a;
};

/** A street is an undirected line, so store its axis in [0, 180). */
export const streetAxis = (deg: number): number => norm360(deg) % 180;

const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const compassWord = (deg: number): string => COMPASS[Math.round(norm360(deg) / 45) % 8]!;

/** 0° straight ahead → 12 o'clock, 90° right → 3 o'clock. */
export const clockFace = (relDeg: number): number => {
  const h = Math.round(norm360(relDeg) / 30) % 12;
  return h === 0 ? 12 : h;
};

export const ARRIVAL_RADIUS_FT = 30;
const AHEAD_CONE_DEG = 20;
/** If the destination is within this many feet of the street line, treat it as on-axis. */
const ON_AXIS_FT = 6;
/** Street-based side only makes sense when the user is roughly walking along the street. */
const MAX_HEADING_TO_STREET_DEG = 50;

export interface OrientationInput {
  user: LatLng;
  destination: LatLng;
  heading: number | null;
  streetBearing: number | null;
}

export interface OrientationResult {
  distanceFeet: number;
  bearingToDestination: number;
  heading: number | null;
  relativeAngle: number | null;
  clock: number | null;
  side: RelativeSide;
  method: 'street-cross-product' | 'relative-bearing' | 'none';
  arrived: boolean;
  instruction: string;
}

/**
 * Decide which side of the user the destination sits on.
 *
 * With a known street axis we orient the street vector in the direction the user
 * is facing, then take the 2D cross product of (street direction) × (user → destination).
 * Negative z = clockwise = RIGHT, positive = LEFT. The dot product tells us ahead vs behind.
 * Without a street axis we fall back to the plain relative bearing.
 */
export function computeOrientation({ user, destination, heading, streetBearing }: OrientationInput): OrientationResult {
  const from = point([user.lng, user.lat]);
  const to = point([destination.lng, destination.lat]);
  const distanceFeet = Math.round(distance(from, to, { units: 'feet' }));
  const bearingToDestination = Math.round(norm360(bearing(from, to)));
  const arrived = distanceFeet <= ARRIVAL_RADIUS_FT;

  if (heading === null) {
    return {
      distanceFeet,
      bearingToDestination,
      heading: null,
      relativeAngle: null,
      clock: null,
      side: 'UNKNOWN',
      method: 'none',
      arrived,
      instruction: arrived
        ? `You are within ${distanceFeet} feet of the destination. Compass unavailable, so side of street is unknown.`
        : `Destination is ${distanceFeet} feet to the ${compassWord(bearingToDestination)}. Compass unavailable.`,
    };
  }

  const h = norm360(heading);
  const relativeAngle = Math.round(norm180(bearingToDestination - h));
  const clock = clockFace(relativeAngle);

  let side: RelativeSide;
  let method: OrientationResult['method'] = 'relative-bearing';

  const axis = streetBearing === null ? null : streetAxis(streetBearing);
  // Pick whichever direction of the street axis matches the way the user faces.
  const streetDir = axis === null ? null : Math.abs(norm180(axis - h)) <= 90 ? axis : axis + 180;

  if (streetDir !== null && Math.abs(norm180(streetDir - h)) <= MAX_HEADING_TO_STREET_DEG) {
    method = 'street-cross-product';
    const s = (streetDir * Math.PI) / 180;
    const b = (bearingToDestination * Math.PI) / 180;
    // Local east/north unit vectors.
    const sx = Math.sin(s), sy = Math.cos(s);
    const dx = Math.sin(b) * distanceFeet, dy = Math.cos(b) * distanceFeet;
    const cross = sx * dy - sy * dx; // perpendicular offset in feet (+ = left)
    const along = sx * dx + sy * dy; // distance along the street (+ = ahead)
    if (Math.abs(cross) < ON_AXIS_FT) side = along >= 0 ? 'AHEAD' : 'BEHIND';
    else side = cross < 0 ? 'RIGHT' : 'LEFT';
    // Behind you and off to one side: still say left/right, the instruction adds "behind".
  } else if (Math.abs(relativeAngle) <= AHEAD_CONE_DEG) side = 'AHEAD';
  else if (Math.abs(relativeAngle) >= 180 - AHEAD_CONE_DEG) side = 'BEHIND';
  else side = relativeAngle > 0 ? 'RIGHT' : 'LEFT';

  return {
    distanceFeet,
    bearingToDestination,
    heading: Math.round(h),
    relativeAngle,
    clock,
    side,
    method,
    arrived,
    instruction: buildInstruction(side, distanceFeet, clock, relativeAngle, arrived),
  };
}

function buildInstruction(side: RelativeSide, feet: number, clock: number, rel: number, arrived: boolean): string {
  const at = `at ${clock} o'clock`;
  const prefix = arrived ? 'Arriving. ' : '';
  const dist = arrived ? `about ${feet} feet` : `${feet} feet`;
  if (side === 'AHEAD') return `${prefix}Entrance is straight ahead, ${dist}.`;
  if (side === 'BEHIND') return `${prefix}Entrance is behind you, ${dist}. Turn around.`;
  if (side === 'UNKNOWN') return `${prefix}Entrance is ${at}, ${dist}.`;
  const s = side === 'LEFT' ? 'left' : 'right';
  // Far away and roughly in front: speak it as "which side of the street", the core CurbSide cue.
  if (Math.abs(rel) <= 45) return `${prefix}Keep going. Entrance is ahead on your ${s} side, ${at}, ${dist}.`;
  if (Math.abs(rel) >= 135) return `${prefix}Entrance is behind you on your ${s} side, ${at}, ${dist}. Turn around.`;
  return `${prefix}Entrance is on your ${s}, ${at}, ${dist}.`;
}

/** Bearing of the street segment closest to `target` on a polyline of [lng, lat] coords. */
export function nearestSegmentBearing(coords: [number, number][], target: LatLng): { bearing: number; distanceFt: number } | null {
  if (coords.length < 2) return null;
  const line = lineString(coords);
  const snapped = nearestPointOnLine(line, point([target.lng, target.lat]), { units: 'feet' });
  const i = Math.min(snapped.properties.index ?? 0, coords.length - 2);
  const a = coords[i]!, b = coords[i + 1]!;
  return { bearing: norm360(bearing(point(a), point(b))), distanceFt: snapped.properties.dist ?? Infinity };
}
