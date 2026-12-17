import { useCallback, useEffect, useRef, useState } from 'react';
import { api, onServerWake } from './lib/api';
import { useAnnouncer } from './lib/announcer';
import { useAuth } from './lib/auth';
import { AuthPanel } from './components/AuthPanel';
import { LocationView } from './components/LocationView';
import { SearchView } from './components/SearchView';

type Route = { name: 'home' } | { name: 'signin'; returnTo: string } | { name: 'location'; id: string };

function parseHash(): Route {
  const h = window.location.hash.replace(/^#/, '');
  const loc = h.match(/^\/locations\/([\w-]+)$/);
  if (loc) return { name: 'location', id: loc[1]! };
  if (h.startsWith('/signin')) return { name: 'signin', returnTo: decodeURIComponent(h.split('?next=')[1] ?? '') };
  return { name: 'home' };
}

export default function App() {
  const { user, logout } = useAuth();
  const { announce, speechEnabled, setSpeechEnabled } = useAnnouncer();
  const [route, setRoute] = useState<Route>(parseHash);
  const [waking, setWaking] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Cold start: Render's free tier sleeps. Warm it up right away and say so if it's slow.
  useEffect(() => {
    const off = onServerWake((state) => {
      setWaking(state === 'waking');
      announce(
        state === 'waking' ? 'Waking up server. This can take up to a minute on first use.' : 'Server is ready.',
        { politeness: state === 'waking' ? 'assertive' : 'polite' },
      );
    });
    api.health().catch(() => {});
    return off;
  }, [announce]);

  // Move focus to the new view's heading so screen reader users know the page changed.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      const target = mainRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? mainRef.current;
      target?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [route]);

  const go = useCallback((hash: string) => {
    window.location.hash = hash;
  }, []);

  const signIn = useCallback(() => go(`/signin?next=${encodeURIComponent(window.location.hash.replace(/^#/, ''))}`), [go]);

  let view;
  if (route.name === 'location')
    view = <LocationView key={route.id} id={route.id} onBack={() => go('/')} onSignIn={signIn} />;
  else if (route.name === 'signin') view = <AuthPanel onDone={() => go(route.returnTo || '/')} />;
  else view = <SearchView onOpen={(id) => go(`/locations/${id}`)} onSignIn={signIn} />;

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => {
        e.preventDefault();
        mainRef.current?.focus();
      }}>
        Skip to main content
      </a>
      <header className="app-header">
        <a
          className="brand"
          href="#/"
          aria-label="CurbSide home"
        >
          <span aria-hidden="true" className="brand-mark">◐</span> CurbSide
        </a>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-small"
            aria-pressed={speechEnabled}
            onClick={() => {
              setSpeechEnabled(!speechEnabled);
              announce(speechEnabled ? 'Spoken alerts off. Your screen reader will read guidance.' : 'Spoken alerts on.', {
                politeness: 'polite',
              });
            }}
          >
            Spoken alerts: {speechEnabled ? 'On' : 'Off'}
          </button>
          {user ? (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                logout();
                announce('Signed out.', { politeness: 'polite' });
              }}
            >
              Sign out<span className="visually-hidden"> {user.email}</span>
            </button>
          ) : (
            route.name !== 'signin' && (
              <button type="button" className="btn btn-small" onClick={signIn}>
                Sign in
              </button>
            )
          )}
        </div>
      </header>

      {waking && (
        <div className="banner" role="status">
          Waking up server… free hosting sleeps when idle, so the first request can take up to a minute.
        </div>
      )}

      <main id="main" ref={mainRef} tabIndex={-1}>
        {view}
      </main>

      <footer className="app-footer">
        <p>
          CurbSide is a last-50-feet companion, not a replacement for your navigation app, cane, or guide dog. Map data ©
          OpenStreetMap contributors.
        </p>
      </footer>
    </>
  );
}
