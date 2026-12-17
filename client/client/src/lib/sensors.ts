import { useCallback, useEffect, useRef, useState } from 'react';

// ------------------------------------------------------------------ math helpers

export const norm360 = (d: number) => ((d % 360) + 360) % 360;
export const angleDiff = (a: number, b: number) => {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
};

/** Haversine distance in feet. */
export function feetBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 20902231; // earth radius in feet
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Move a point `feet` along `bearingDeg`. */
export function offsetPoint(p: { lat: number; lng: number }, bearingDeg: number, feet: number) {
  const b = (bearingDeg * Math.PI) / 180;
  const dLat = (feet * Math.cos(b)) / 364000;
  const dLng = (feet * Math.sin(b)) / (364000 * Math.cos((p.lat * Math.PI) / 180));
  return { lat: p.lat + dLat, lng: p.lng + dLng };
}

// ------------------------------------------------------------------ compass

type IOSOrientationEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type PermissionCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

export type CompassState = 'idle' | 'needs-permission' | 'active' | 'denied' | 'unsupported';

/** Smoothing factor for the circular moving average (lower = smoother, laggier). */
const HEADING_ALPHA = 0.2;

/**
 * Compass heading in degrees from north, smoothed with an exponential moving
 * average on the unit circle so 359° → 1° doesn't swing through 180°.
 * iOS needs an explicit permission request from a user gesture.
 */
export function useCompass(enabled: boolean) {
  const [heading, setHeading] = useState<number | null>(null);
  const vec = useRef<{ x: number; y: number } | null>(null);
  const supported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  const needsPermission = supported && typeof (DeviceOrientationEvent as PermissionCtor).requestPermission === 'function';
  const [permission, setPermission] = useState<'granted' | 'denied' | 'unknown'>(needsPermission ? 'unknown' : 'granted');

  const state: CompassState = !enabled
    ? 'idle'
    : !supported
      ? 'unsupported'
      : permission === 'denied'
        ? 'denied'
        : permission === 'unknown'
          ? 'needs-permission'
          : 'active';

  /** iOS only allows this from a user gesture, hence the explicit button. */
  const requestPermission = useCallback(async () => {
    try {
      const result = await (DeviceOrientationEvent as PermissionCtor).requestPermission!();
      setPermission(result === 'granted' ? 'granted' : 'denied');
    } catch {
      setPermission('denied');
    }
  }, []);

  useEffect(() => {
    if (state !== 'active') return;

    const push = (raw: number) => {
      const r = (raw * Math.PI) / 180;
      const v = vec.current;
      vec.current = v
        ? { x: v.x + HEADING_ALPHA * (Math.cos(r) - v.x), y: v.y + HEADING_ALPHA * (Math.sin(r) - v.y) }
        : { x: Math.cos(r), y: Math.sin(r) };
      setHeading(norm360((Math.atan2(vec.current.y, vec.current.x) * 180) / Math.PI));
    };

    const onIOS = (e: Event) => {
      const ev = e as IOSOrientationEvent;
      if (typeof ev.webkitCompassHeading === 'number') push(ev.webkitCompassHeading);
    };
    const onAbsolute = (e: Event) => {
      const ev = e as DeviceOrientationEvent;
      if (ev.alpha === null) return;
      const screenAngle = screen.orientation?.angle ?? 0;
      push(norm360(360 - ev.alpha + screenAngle));
    };

    window.addEventListener('deviceorientation', onIOS);
    window.addEventListener('deviceorientationabsolute', onAbsolute);
    return () => {
      window.removeEventListener('deviceorientation', onIOS);
      window.removeEventListener('deviceorientationabsolute', onAbsolute);
    };
  }, [state]);

  const reset = useCallback(() => {
    vec.current = null;
    setHeading(null);
  }, []);

  return { heading, state, requestPermission, reset };
}

// ------------------------------------------------------------------ GPS

export interface Fix {
  lat: number;
  lng: number;
  accuracyFt: number;
  /** GPS course over ground, only meaningful while walking. */
  course: number | null;
}

export function useGeolocation(enabled: boolean) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [error, setError] = useState<string | null>(null);
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  useEffect(() => {
    if (!enabled || !supported) return;
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setError(null);
        setFix({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyFt: Math.round(pos.coords.accuracy * 3.281),
          course: pos.coords.heading !== null && !Number.isNaN(pos.coords.heading) && (pos.coords.speed ?? 0) > 0.5 ? pos.coords.heading : null,
        });
      },
      (err) =>
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access in your browser settings.'
            : 'Could not get your location. Move to an open area and try again.',
        ),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, supported]);

  return { fix, error: supported ? error : 'Location is not available on this device.' };
}
