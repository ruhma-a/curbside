import { useId, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { useAnnouncer } from '../lib/announcer';

interface Props {
  onDone: () => void;
}

export function AuthPanel({ onDone }: Props) {
  const { login, register } = useAuth();
  const { announce } = useAnnouncer();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (mode === 'login' ? login(email, password) : register(email, password));
      announce(mode === 'login' ? 'Signed in.' : 'Account created. You are signed in.', { politeness: 'polite' });
      onDone();
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg);
      announce(msg);
    } finally {
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';
  return (
    <section className="card" aria-labelledby={`${id}-h`}>
      <h1 id={`${id}-h`} tabIndex={-1} data-autofocus>
        {isLogin ? 'Sign in' : 'Create an account'}
      </h1>
      <p>You only need an account to add, edit, or delete entrance notes. Browsing and guidance work without one.</p>

      <form onSubmit={submit} noValidate={false}>
        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-pw`}>Password</label>
          <input
            id={`${id}-pw`}
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
            minLength={isLogin ? undefined : 8}
            aria-describedby={isLogin ? undefined : `${id}-pw-hint`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {!isLogin && (
            <p id={`${id}-pw-hint`} className="hint">
              At least 8 characters.
            </p>
          )}
        </div>
        {error && (
          <p className="error" id={`${id}-err`}>
            {error}
          </p>
        )}
        <div className="button-row">
          <button type="submit" className="btn btn-primary btn-large" disabled={busy}>
            {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
          </button>
          <button
            type="button"
            className="btn btn-link"
            onClick={() => {
              setMode(isLogin ? 'register' : 'login');
              setError(null);
            }}
          >
            {isLogin ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
        </div>
      </form>
    </section>
  );
}
