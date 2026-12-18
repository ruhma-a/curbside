import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { useAnnouncer } from '../lib/announcer';
import { useAuth } from '../lib/auth';
import { formatAddress, type GeocodeResult, type Location } from '../lib/types';

interface Props {
  onOpen: (id: string) => void;
  onSignIn: () => void;
}

export function SearchView({ onOpen, onSignIn }: Props) {
  const { announce } = useAnnouncer();
  const { user, logout } = useAuth();
  const id = useId();

  const [community, setCommunity] = useState<Location[] | null>(null);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [mine, setMine] = useState<Location[] | null>(null);
  const [mineError, setMineError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);

  useEffect(() => {
    api
      .listLocations('', true)
      .then(setCommunity)
      .catch((err: Error) => setCommunityError(err.message));
  }, []);

  const loadMine = useCallback(() => {
    if (!user) return;
    api
      .myLocations()
      .then((l) => {
        setMine(l);
        setMineError(null);
      })
      .catch((err: Error) => {
        if (err instanceof ApiError && err.status === 401) logout();
        else setMineError(err.message);
      });
  }, [user, logout]);

  useEffect(loadMine, [loadMine]);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 3) {
      setSearchError('Type at least 3 characters.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const near = await currentPosition();
      const r = await api.geocode(query.trim(), near ?? undefined);
      setResults(r);
      announce(r.length ? `${r.length} addresses found.` : 'No addresses found. Try adding the city.', {
        politeness: 'polite',
      });
    } catch (err) {
      setSearchError((err as Error).message);
      announce((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const choose = async (r: GeocodeResult, idx: number) => {
    if (!user) {
      // Already a community place? Open it without an account.
      const existing = community?.find((l) => l.normalizedAddress === r.address.toLowerCase());
      if (existing) return onOpen(existing.id);
      announce('Sign in to open a new destination. It will be saved privately to My places.');
      return onSignIn();
    }
    setSavingIdx(idx);
    try {
      const loc = await api.saveLocation({
        name: r.name,
        normalizedAddress: r.address,
        latitude: r.latitude,
        longitude: r.longitude,
      });
      onOpen(loc.id);
    } catch (err) {
      setSearchError((err as Error).message);
      announce((err as Error).message);
    } finally {
      setSavingIdx(null);
    }
  };

  const remove = async (loc: Location) => {
    try {
      await api.removeMyLocation(loc.id);
      setMine((m) => m?.filter((l) => l.id !== loc.id) ?? null);
      announce(`${loc.name} removed from My places.`, { politeness: 'polite' });
    } catch (err) {
      announce((err as Error).message);
    }
  };

  const f = filter.trim().toLowerCase();
  const matches = (l: Location) => !f || l.name.toLowerCase().includes(f) || l.normalizedAddress.includes(f);
  const visible = (community ?? []).filter(matches);

  return (
    <>
      <h1 tabIndex={-1} data-autofocus>
        Where are you going?
      </h1>

      <section className="card" aria-labelledby={`${id}-search-h`}>
        <h2 id={`${id}-search-h`}>Find an address</h2>
        <form role="search" onSubmit={search}>
          <div className="field">
            <label htmlFor={`${id}-q`}>Address or place name</label>
            <div className="input-row">
              <input
                id={`${id}-q`}
                type="search"
                autoComplete="street-address"
                enterKeyHint="search"
                placeholder="e.g. 695 Park Ave, New York"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={searching}>
                {searching ? 'Searching…' : 'Search'}
              </button>
            </div>
          </div>
        </form>
        <p className="hint">Places you open are saved privately to My places. They only become public if you add an entrance note.</p>
        {searchError && <p className="error">{searchError}</p>}
        {results && results.length > 0 && (
          <ul className="list" aria-label="Address results">
            {results.map((r, i) => (
              <li key={`${r.osmId}-${i}`}>
                <button type="button" className="list-button" onClick={() => choose(r, i)} disabled={savingIdx !== null}>
                  <span className="list-title">{r.name}</span>
                  <span className="list-sub">{r.address}</span>
                  <span className="list-action">{savingIdx === i ? 'Opening…' : 'Open destination'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {user && (
        <section className="card" aria-labelledby={`${id}-mine-h`}>
          <h2 id={`${id}-mine-h`}>My places</h2>
          <p className="hint">Only you can see this list.</p>
          {mineError && <p className="error">{mineError}</p>}
          {!mine && !mineError && <p>Loading…</p>}
          {mine && mine.length === 0 && <p>Places you open from search will appear here.</p>}
          <ul className="list" aria-label="My places">
            {mine?.map((l) => (
              <li key={l.id} className="place-row">
                <PlaceLink location={l} onOpen={onOpen} />
                <button type="button" className="btn btn-small" onClick={() => remove(l)}>
                  Remove<span className="visually-hidden"> {l.name} from My places</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card" aria-labelledby={`${id}-saved-h`}>
        <h2 id={`${id}-saved-h`}>Community destinations</h2>
        <p className="hint">Places where someone has shared an entrance note.</p>
        <div className="field">
          <label htmlFor={`${id}-filter`}>Filter community destinations</label>
          <input id={`${id}-filter`} type="text" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        {communityError && <p className="error">{communityError}</p>}
        {!community && !communityError && <p>Loading…</p>}
        {community && visible.length === 0 && <p>No community destinations match.</p>}
        <ul className="list" aria-label="Community destinations">
          {visible.map((l) => (
            <li key={l.id}>
              <PlaceLink location={l} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function PlaceLink({ location: l, onOpen }: { location: Location; onOpen: (id: string) => void }) {
  return (
    <a
      className="list-button"
      href={`#/locations/${l.id}`}
      onClick={(e) => {
        e.preventDefault();
        onOpen(l.id);
      }}
    >
      <span className="list-title">{l.name}</span>
      <span className="list-sub">{formatAddress(l.normalizedAddress)}</span>
      <span className="list-action">
        {l.notes.length} entrance {l.notes.length === 1 ? 'note' : 'notes'}
      </span>
    </a>
  );
}

/** Best-effort quick position to bias search results; never blocks for long. */
function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { maximumAge: 300000, timeout: 2500 },
    );
  });
}
