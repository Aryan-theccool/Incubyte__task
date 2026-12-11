import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LoaderCircle, Ticket } from 'lucide-react';
import { Modal } from './Modal';
import { post } from '../api';
import type { Session } from '../types';
import { messageOf } from '../utils';

export function AuthModal({
  onClose,
  onSession,
}: {
  onClose: () => void;
  onSession: (session: Session) => void;
}) {
  const [register, setRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await authenticate(values);
  }
  async function authenticate(values: Record<string, FormDataEntryValue>) {
    setBusy(true);
    setError('');
    try {
      const session = await post<Session>(`/auth/${register ? 'register' : 'login'}`, values);
      onSession(session);
      onClose();
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={register ? 'Your next good memory starts here.' : 'Good to have you here.'}
      onClose={onClose}
    >
      <div className="auth-intro">
        <span className="round-icon">
          <Ticket size={24} />
        </span>
        <p>
          {register
            ? 'Make a little room for real life. Create your free Encore account.'
            : 'Sign in to discover something worth stepping out for.'}
        </p>
      </div>
      <form onSubmit={submit} className="form-stack">
        {register && (
          <label>
            Your name
            <input
              name="name"
              autoComplete="name"
              maxLength={80}
              required
              placeholder="What should we call you?"
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </label>
        <label>
          Password
          <div className="password-field">
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={register ? 'new-password' : 'current-password'}
              minLength={register ? 10 : 1}
              maxLength={72}
              required
              placeholder={register ? 'At least 10 characters' : 'Your password'}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>
        {error && (
          <p role="alert" className="error-message">
            {error}
          </p>
        )}
        <button className="button button-primary full" disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={18} />
          ) : (
            <>
              {register ? 'Create account' : 'Sign in'}
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </form>
      <p className="auth-switch">
        {register ? 'Already part of the crowd?' : 'New around here?'}{' '}
        <button
          onClick={() => {
            setRegister(!register);
            setError('');
          }}
        >
          {register ? 'Sign in' : 'Create an account'}
        </button>
      </p>
      {import.meta.env.DEV && !register && (
        <div className="demo-option">
          <span>JUST HAVING A LOOK?</span>
          <button
            disabled={busy}
            onClick={() =>
              authenticate({ email: 'hello@encore.local', password: 'EncoreDemo2026!' })
            }
          >
            Explore with the demo account <ArrowRight size={15} />
          </button>
          <small>Uses a shared local demo account. Please don’t enter personal details.</small>
        </div>
      )}
    </Modal>
  );
}
