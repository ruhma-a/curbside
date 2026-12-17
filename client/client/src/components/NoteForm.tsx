import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { StreetSide } from '../lib/types';

interface Props {
  initialSide?: StreetSide;
  initialText?: string;
  submitLabel: string;
  onSubmit: (side: StreetSide, text: string) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
}

const MAX = 500;

export function NoteForm({ initialSide = 'UNKNOWN', initialText = '', submitLabel, onSubmit, onCancel, autoFocus }: Props) {
  const id = useId();
  const [side, setSide] = useState<StreetSide>(initialSide);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) textRef.current?.focus();
  }, [autoFocus]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setError('Describe the entrance before saving.');
      textRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(side, text.trim());
      if (!initialText) {
        setText('');
        setSide('UNKNOWN');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="note-form">
      <fieldset className="field" aria-describedby={`${id}-side-hint`}>
        <legend>Which side of the street is the entrance on?</legend>
        <p className="hint" id={`${id}-side-hint`}>
          As seen while walking along the street toward the entrance.
        </p>
        <div className="segmented">
          {(['LEFT', 'RIGHT', 'UNKNOWN'] as StreetSide[]).map((s) => (
            <label key={s} className={side === s ? 'checked' : undefined}>
              <input type="radio" name={`${id}-side`} value={s} checked={side === s} onChange={() => setSide(s)} />
              {s === 'LEFT' ? 'Left' : s === 'RIGHT' ? 'Right' : 'Not sure'}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor={`${id}-text`}>Entrance description</label>
        <textarea
          id={`${id}-text`}
          ref={textRef}
          rows={4}
          maxLength={MAX}
          aria-describedby={`${id}-count ${error ? `${id}-err` : ''}`}
          aria-invalid={error ? true : undefined}
          placeholder="e.g. Recessed glass door between a pharmacy and a bank. Two steps up; ramp on the left."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="hint" id={`${id}-count`}>
          {text.length} of {MAX} characters
        </p>
      </div>

      {error && (
        <p className="error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
