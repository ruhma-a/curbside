export type StreetSide = 'LEFT' | 'RIGHT' | 'UNKNOWN';
export type RelativeSide = StreetSide | 'AHEAD' | 'BEHIND';

export interface EntranceNote {
  id: string;
  sideOfStreet: StreetSide;
  landmarkText: string;
  locationId: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Location {
  id: string;
  name: string;
  normalizedAddress: string;
  latitude: number;
  longitude: number;
  streetBearing: number | null;
  createdAt: string;
  notes: EntranceNote[];
}

export interface GeocodeResult {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  osmId: string | null;
}

export interface Orientation {
  location: { id: string; name: string };
  streetBearing: number | null;
  streetSource: string;
  distanceFeet: number;
  bearingToDestination: number;
  heading: number | null;
  relativeAngle: number | null;
  clock: number | null;
  side: RelativeSide;
  method: string;
  arrived: boolean;
  instruction: string;
  notes: EntranceNote[];
}

export interface AuthUser {
  id: string;
  email: string;
}

/** "695 park ave, new york, ny 10065" → "695 Park Ave, New York, NY 10065" */
export const formatAddress = (a: string) =>
  a.replace(/\b([a-z])([a-z]*)/g, (_, f: string, r: string) => f.toUpperCase() + r).replace(/\b([A-Z][a-z])(?= \d{5}\b)/g, (s) => s.toUpperCase());

export const SIDE_LABEL: Record<StreetSide, string> = {
  LEFT: 'Left side',
  RIGHT: 'Right side',
  UNKNOWN: 'Side not specified',
};
