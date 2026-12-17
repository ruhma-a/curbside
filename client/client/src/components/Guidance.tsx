import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAnnouncer } from '../lib/announcer';
import { angleDiff, feetBetween, norm360, offsetPoint, useCompass, useGeolocation } from '../lib/sensors';
import type { Location, Orientation, RelativeSide } from '../lib/types';

// ---- Thresholds that keep speech calm despite GPS drift and compass jitter.
const MIN_REQUEST_GAP_MS = 1500;
const MOVE_THRESHOLD_FT = 10;
const HEADING_THRESHOLD_DEG = 15;
const HEARTBEAT_MS = 10000;
const MIN_SPEECH_GAP_MS = 4000;
const REPEAT_UNCHANGED_MS = 20000;
const ARRIVAL_REARM_FT = 60;

const distanceBucket = (ft: number) => (ft <= 30 ? 30 : ft <= 50 ? 50 : ft <= 100 ? 100 : ft <= 200 ? 200 : ft <= 400 ? 400 : 1000);

interface Props {
  location: Location;
}

type Pos = { lat: number; lng: number };

export function Guidance({ location }: Props) {
  const { announce, isSpeaking, speechEnabled } = useAnnouncer();
  const [active, setActive] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [orientation, setOrientation] = useState<Orientation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const geo = useGeolocation(active && !simulating);
  const compass = useCompass(active && !simulating);

  // ---- Simulated walk for demos / desktop testing
  const [sim, setSim] = useState<{ pos: Pos; heading: number } | null>(null);
  const simTimer = useRef<number | undefined>(undefined);

  const pos: Pos | null = simulating ? (sim?.pos ?? null) : geo.fix;
  const heading: number | null = simulating ? (sim?.heading ?? null) : (compass.heading ?? geo.fix?.course ?? null);

  // ---- Request throttling
  const last = useRef<{ pos: Pos; heading: number | null; at: number } | null>(null);
  const inFlight = useRef(false);
  const [tick, setTick] = useState(0);

  // ---- Speech state
  const speech = useRef({ key: '', side: '' as RelativeSide | '', pendingSide: '' as RelativeSide | '', at: 0, arrived: false });

  const speakGuidance = useCallback(
    (o: Orientation) => {
      const s = speech.current;
      const now = Date.now();

      if (o.arrived && !s.arrived) {
        s.arrived = true;
        s.at = now;
        s.key = `arrived`;
        const note = o.notes[0]?.landmarkText;
        announce(note ? `${o.instruction} Entrance note: ${note}` : o.instruction, { speak: true, interrupt: true });
        return;
      }
      if (s.arrived && o.distanceFeet > ARRIVAL_REARM_FT) s.arrived = false;
      if (s.arrived) return;

      // Hysteresis: a new side must show up twice in a row before we announce it.
      let side = s.side;
      if (o.side !== s.side) {
        if (s.side === '' || s.pendingSide === o.side) side = o.side;
        s.pendingSide = o.side;
      } else s.pendingSide = '';

      const key = `${side}|${distanceBucket(o.distanceFeet)}`;
      const changed = key !== s.key;
      const gapOk = now - s.at >= MIN_SPEECH_GAP_MS && !isSpeaking();
      if (gapOk && (changed || now - s.at >= REPEAT_UNCHANGED_MS) && side === o.side) {
        s.key = key;
        s.side = side;
        s.at = now;
        announce(o.instruction, { speak: true });
      }
    },
    [announce, isSpeaking],
  );

  // Heartbeat so a stationary user still gets refreshed guidance.
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 3000);
    return () => clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active || !pos || inFlight.current) return;
    const now = Date.now();
    const prev = last.current;
    if (prev) {
      if (now - prev.at < MIN_REQUEST_GAP_MS) return;
      const moved = feetBetween(prev.pos, pos) >= MOVE_THRESHOLD_FT;
      const turned =
        heading !== null && (prev.heading === null || angleDiff(prev.heading, heading) >= HEADING_THRESHOLD_DEG);
      if (!moved && !turned && now - prev.at < HEARTBEAT_MS) return;
    }
    last.current = { pos, heading, at: now };
    inFlight.current = true;
    api
      .orientation(location.id, pos.lat, pos.lng, heading)
      .then((o) => {
        setOrientation(o);
        setError(null);
        speakGuidance(o);
      })
      .catch((err: Error) => {
        setError(err.message);
        announce(err.message, { politeness: 'assertive' });
      })
      .finally(() => {
        inFlight.current = false;
      });
  }, [active, pos, heading, tick, location.id, speakGuidance, announce]);

  const start = () => {
    speech.current = { key: '', side: '', pendingSide: '', at: 0, arrived: false };
    last.current = null;
    setOrientation(null);
    setActive(true);
    announce(`Guidance started for ${location.name}. Hold your phone flat, pointing the way you are walking.`, {
      speak: true,
      interrupt: true,
    });
  };

  const stop = useCallback(() => {
    setActive(false);
    setSimulating(false);
    setSim(null);
    clearInterval(simTimer.current);
    compass.reset();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    announce('Guidance stopped.', { politeness: 'polite' });
  }, [announce, compass]);

  useEffect(() => () => clearInterval(simTimer.current), []);

  const startSimulation = () => {
    // Walk along the street toward the entrance, on the sidewalk ~15 ft from the door.
    const axis = location.streetBearing ?? orientation?.streetBearing ?? 0;
    const doorSide = location.notes.find((n) => n.sideOfStreet !== 'UNKNOWN')?.sideOfStreet ?? 'RIGHT';
    const dest = { lat: location.latitude, lng: location.longitude };
    const sidewalk = offsetPoint(dest, axis + (doorSide === 'RIGHT' ? -90 : 90), 15);
    let along = -360;
    const step = () => {
      along = Math.min(along + 18, 10);
      const jitter = (Math.random() - 0.5) * 16; // fake compass noise to show the smoothing
      setSim({ pos: offsetPoint(sidewalk, axis, along), heading: norm360(axis + jitter) });
      if (along >= 10) clearInterval(simTimer.current);
    };
    setSimulating(true);
    step();
    simTimer.current = window.setInterval(step, 1500);
    start();
  };

  const needsCompassButton = active && !simulating && compass.state === 'needs-permission';

  return (
    <section className="card guidance" aria-labelledby="guidance-heading">
      <h2 id="guidance-heading">Arrival guidance</h2>

      {!active ? (
        <>
          <p>
            Spoken directions for the last 50 feet: which side of the street the entrance is on, clock direction, and
            distance. {speechEnabled ? '' : 'Spoken alerts are off, so your screen reader will read updates instead.'}
          </p>
          <div className="button-row">
            <button type="button" className="btn btn-primary btn-large" onClick={start}>
              Start guidance
            </button>
            <button type="button" className="btn" onClick={startSimulation}>
              Demo: simulate walk
            </button>
          </div>
        </>
      ) : (
        <>
          {needsCompassButton && (
            <div className="callout">
              <p>Your phone needs permission to use the compass so CurbSide knows which way you are facing.</p>
              <button type="button" className="btn btn-primary btn-large" onClick={compass.requestPermission}>
                Allow compass
              </button>
            </div>
          )}
          {compass.state === 'denied' && !simulating && (
            <p className="error">Compass permission denied. Guidance will use your walking direction instead.</p>
          )}
          {geo.error && !simulating && <p className="error">{geo.error}</p>}
          {error && <p className="error">{error}</p>}

          <div className="instruction">
            {orientation ? (
              <>
                <p className={`side side-${orientation.side.toLowerCase()}`}>
                  {orientation.arrived ? 'Arriving' : sideLabel(orientation.side)}
                </p>
                <p className="instruction-text">{orientation.instruction}</p>
              </>
            ) : (
              <p className="instruction-text">{pos ? 'Calculating…' : 'Finding your location…'}</p>
            )}
          </div>

          <dl className="readout">
            <div>
              <dt>Distance</dt>
              <dd>{orientation ? `${orientation.distanceFeet} ft` : '—'}</dd>
            </div>
            <div>
              <dt>Heading</dt>
              <dd>{heading === null ? 'No compass' : `${Math.round(heading)}°`}</dd>
            </div>
            <div>
              <dt>GPS accuracy</dt>
              <dd>{simulating ? 'Simulated' : geo.fix ? `±${geo.fix.accuracyFt} ft` : '—'}</dd>
            </div>
            <div>
              <dt>Street side from</dt>
              <dd>{orientation ? methodLabel(orientation) : '—'}</dd>
            </div>
          </dl>

          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary btn-large"
              disabled={!orientation}
              onClick={() => orientation && announce(orientation.instruction, { speak: true, interrupt: true })}
            >
              Repeat direction
            </button>
            <button type="button" className="btn btn-danger btn-large" onClick={stop}>
              Stop guidance
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function sideLabel(side: RelativeSide) {
  return { LEFT: 'On your left', RIGHT: 'On your right', AHEAD: 'Straight ahead', BEHIND: 'Behind you', UNKNOWN: 'Side unknown' }[side];
}

function methodLabel(o: Orientation) {
  if (o.method === 'street-cross-product') return `Street centerline (${o.streetSource})`;
  if (o.method === 'relative-bearing') return 'Your heading';
  return 'Unavailable';
}
