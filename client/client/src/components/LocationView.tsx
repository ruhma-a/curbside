import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useAnnouncer } from '../lib/announcer';
import { useAuth } from '../lib/auth';
import { SIDE_LABEL, formatAddress, type EntranceNote, type Location, type StreetSide } from '../lib/types';
import { Guidance } from './Guidance';
import { NoteForm } from './NoteForm';

interface Props {
  id: string;
  onBack: () => void;
  onSignIn: () => void;
}

export function LocationView({ id, onBack, onSignIn }: Props) {
  const { announce } = useAnnouncer();
  const { user, logout } = useAuth();
  const hid = useId();
  const [location, setLocation] = useState<Location | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const notesHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(
    (fresh = false) =>
      api
        .getLocation(id, fresh)
        .then(setLocation)
        .catch((err: Error) => setError(err.message)),
    [id],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  /** Shared handling for protected calls: an expired token sends you to sign in. */
  const guard = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        announce('Your session expired. Please sign in again.');
        onSignIn();
        return;
      }
      throw err;
    }
  };

  const addNote = (side: StreetSide, text: string) =>
    guard(async () => {
      await api.createNote(id, side, text);
      await load(true);
      announce('Entrance note added.', { politeness: 'polite' });
    });

  const updateNote = (note: EntranceNote, side: StreetSide, text: string) =>
    guard(async () => {
      await api.updateNote(note.id, { sideOfStreet: side, landmarkText: text });
      setEditingId(null);
      await load(true);
      announce('Entrance note updated.', { politeness: 'polite' });
      notesHeading.current?.focus();
    });

  const deleteNote = async (note: EntranceNote) => {
    if (!window.confirm('Delete this entrance note? This cannot be undone.')) return;
    try {
      await guard(async () => {
        await api.deleteNote(note.id);
        await load(true);
        announce('Entrance note deleted.', { politeness: 'polite' });
        notesHeading.current?.focus();
      });
    } catch (err) {
      announce((err as Error).message);
    }
  };

  if (error) {
    return (
      <>
        <h1 tabIndex={-1} data-autofocus>
          Destination unavailable
        </h1>
        <p className="error">{error}</p>
        <button type="button" className="btn" onClick={onBack}>
          Back to search
        </button>
      </>
    );
  }
  if (!location) return <p role="status">Loading destination…</p>;

  return (
    <>
      <nav aria-label="Breadcrumb">
        <button type="button" className="btn btn-link back" onClick={onBack}>
          ← All destinations
        </button>
      </nav>

      <h1 tabIndex={-1} data-autofocus>
        {location.name}
      </h1>
      <p className="address">{formatAddress(location.normalizedAddress)}</p>

      <Guidance location={location} />

      <section className="card" aria-labelledby={`${hid}-notes`}>
        <h2 id={`${hid}-notes`} ref={notesHeading} tabIndex={-1}>
          Entrance notes ({location.notes.length})
        </h2>
        {location.notes.length === 0 && <p>No notes yet. Be the first to describe this entrance.</p>}
        <ul className="notes">
          {location.notes.map((n) => {
            const mine = user?.id === n.authorId;
            return (
              <li key={n.id} className="note">
                {editingId === n.id ? (
                  <NoteForm
                    initialSide={n.sideOfStreet}
                    initialText={n.landmarkText}
                    submitLabel="Save changes"
                    autoFocus
                    onSubmit={(side, text) => updateNote(n, side, text)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <article aria-label={`${SIDE_LABEL[n.sideOfStreet]} note`}>
                    <p className={`badge badge-${n.sideOfStreet.toLowerCase()}`}>{SIDE_LABEL[n.sideOfStreet]}</p>
                    <p className="note-text">{n.landmarkText}</p>
                    <p className="note-meta">
                      {mine ? 'Your note' : 'Community note'} · updated{' '}
                      <time dateTime={n.updatedAt}>{new Date(n.updatedAt).toLocaleDateString()}</time>
                    </p>
                    {mine && (
                      <div className="button-row">
                        <button type="button" className="btn" onClick={() => setEditingId(n.id)}>
                          Edit<span className="visually-hidden"> note</span>
                        </button>
                        <button type="button" className="btn btn-danger" onClick={() => deleteNote(n)}>
                          Delete<span className="visually-hidden"> note</span>
                        </button>
                      </div>
                    )}
                  </article>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card" aria-labelledby={`${hid}-add`}>
        <h2 id={`${hid}-add`}>Add an entrance note</h2>
        {user ? (
          <>
            {location.notes.length === 0 && (
              <p className="hint">
                Adding a note shares this place publicly under Community destinations. Don't add notes to private homes.
              </p>
            )}
            <NoteForm submitLabel="Add note" onSubmit={addNote} />
          </>
        ) : (
          <>
            <p>Sign in to share what the entrance looks like: steps, scaffolding, neighboring doors.</p>
            <button type="button" className="btn btn-primary" onClick={onSignIn}>
              Sign in to add a note
            </button>
          </>
        )}
      </section>
    </>
  );
}
