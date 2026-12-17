import { useEffect, useId, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useAnnouncer } from '../lib/announcer';
import { useAuth } from '../lib/auth';
import { formatAddress, type GeocodeResult, type Location } from '../lib/types';

interface Props {
  onOpen: (id: string) => void;
  onSignIn: () => void;
}

export function SearchView({ onOpen, onSignIn }: Props) {
  const { announce } = useAnnouncer();
  const { user } = useAuth();
  const id = useId();

  const [saved, setSaved] = useState<Location[] | null>(null);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);

  useEffect(() => {
    api
      .listLocations('', true)
      .then(setSaved)
      .catch((err: Error) => setSavedError(err.message));
  }, []);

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
    // Already saved? Open it directly.
    const existing = saved?.find((l) => l.normalizedAddress === r.address.toLowerCase());
    if (existing) return onOpen(existing.id);
    if (!user) {
      announce('Sign in to save a new destination.');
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

  const visible = (saved ?? []).filter((l) => {
    const f = filter.trim().toLowerCase();
    return !f || l.name.toLowerCase().includes(f) || l.normalizedAddress.includes(f);
  });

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
        {searchError && <p className="error">{searchError}</p>}
        {results && results.length > 0 && (
          <ul className="list" aria-label="Address results">
            {results.map((r, i) => (
              <li key={`${r.osmId}-${i}`}>
                <button type="button" className="list-button" onClick={() => choose(r, i)} disabled={savingIdx !== null}>
                  <span className="list-title">{r.name}</span>
                  <span className="list-sub">{r.address}</span>
                  <span className="list-action">{savingIdx === i ? 'Saving…' : 'Open destination'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby={`${id}-saved-h`}>
        <h2 id={`${id}-saved-h`}>Saved destinations</h2>
        <div className="field">
          <label htmlFor={`${id}-filter`}>Filter saved destinations</label>
          <input id={`${id}-filter`} type="text" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        {savedError && <p className="error">{savedError}</p>}
        {!saved && !savedError && <p>Loading…</p>}
        {saved && visible.length === 0 && <p>No saved destinations match.</p>}
        <ul className="list" aria-label="Saved destinations">
          {visible.map((l) => (
            <li key={l.id}>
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
            </li>
          ))}
        </ul>
      </section>
    </>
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
