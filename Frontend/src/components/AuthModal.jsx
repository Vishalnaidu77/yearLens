import { useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext.jsx';
import { useFocusTrap } from '../hooks/useFocusTrap.js';

export function AuthModal() {
  const { authOpen, authMode, setAuthMode, closeAuth, login, register } = useWorkspace();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const modalRef = useFocusTrap(authOpen, closeAuth);
  if (!authOpen) return null;

  const isSignup = authMode === 'register';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isSignup) {
        await register({ name: name.trim(), email: email.trim(), password });
      } else {
        await login({ email: email.trim(), password });
      }
      setName('');
      setPassword('');
      closeAuth();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="overlay centered no-print"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuth();
      }}
    >
      <div
        ref={modalRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        tabIndex={-1}
        style={{ maxWidth: 440 }}
      >
        <div className="row-between" style={{ marginBottom: '0.85rem' }}>
          <div>
            <p className="section-eyebrow">YearLens Account</p>
            <h2 id="auth-modal-title" style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem' }}>
              {isSignup ? 'Create your account' : 'Sign in'}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={closeAuth} aria-label="Close sign in dialog">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="row" role="tablist" aria-label="Authentication mode" style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            role="tab"
            aria-selected={!isSignup}
            className={`btn btn-sm${!isSignup ? ' btn-primary' : ''}`}
            onClick={() => {
              setAuthMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isSignup}
            className={`btn btn-sm${isSignup ? ' btn-primary' : ''}`}
            onClick={() => {
              setAuthMode('register');
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="banner error" role="alert" style={{ marginBottom: '0.9rem' }}>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack">
          {isSignup && (
            <div className="field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                autoComplete="name"
                placeholder="Maya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isSignup ? 8 : 1}
              maxLength={128}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <span className="spinner" aria-hidden="true" />
            ) : isSignup ? (
              <UserPlus size={15} aria-hidden="true" />
            ) : (
              <LogIn size={15} aria-hidden="true" />
            )}
            <span>{submitting ? 'Please wait…' : isSignup ? 'Create Account' : 'Sign In'}</span>
          </button>
        </form>

        <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: '0.9rem' }}>
          Accounts are stored securely in MongoDB with salted bcrypt hashes and HS256 JWT sessions.
        </p>
      </div>
    </div>
  );
}
