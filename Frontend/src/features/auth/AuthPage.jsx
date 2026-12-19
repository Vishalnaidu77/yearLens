import { useState } from 'react';
import { ArrowLeft, LogIn, UserPlus } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BrandMark } from '../../components/BrandMark.jsx';
import { useWorkspace } from '../../context/WorkspaceContext.jsx';
import { STAGE_PATHS } from '../../navigation.js';

/**
 * Dedicated /login and /register page matching YearLens's editorial design.
 * Redirects straight to /workspace once authenticated.
 */
export function AuthPage({ mode = 'login' }) {
  const { user, authReady, login, register } = useWorkspace();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === 'register';

  if (authReady && user) {
    return <Navigate to={STAGE_PATHS.ingest} replace />;
  }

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
      navigate(STAGE_PATHS.ingest, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <header className="landing-header">
        <div className="landing-width landing-header-inner">
          <Link className="brand landing-brand" to="/" aria-label="YearLens home">
            <span className="brand-mark"><BrandMark /></span>
            <span className="brand-title">YearLens</span>
          </Link>
          <Link className="landing-back-link" to="/">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main className="auth-main">
        <section className="card auth-card" aria-labelledby="auth-page-title">
          <p className="section-eyebrow">YearLens Account</p>
          <h1 id="auth-page-title" className="section-title" style={{ marginBottom: '0.35rem' }}>
            {isSignup ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="section-lead" style={{ marginBottom: '1.25rem', fontSize: '0.94rem' }}>
            {isSignup
              ? 'Save your private year-in-review reflections, insights, and shareable stories under your account.'
              : 'Sign in to access your protected workspace, insights, and year-ahead plan.'}
          </p>

          <div className="row" role="tablist" aria-label="Authentication mode" style={{ marginBottom: '1.1rem' }}>
            <Link
              to="/login"
              role="tab"
              aria-selected={!isSignup}
              className={`btn btn-sm${!isSignup ? ' btn-primary' : ''}`}
              style={{ textDecoration: 'none' }}
              onClick={() => setError('')}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              role="tab"
              aria-selected={isSignup}
              className={`btn btn-sm${isSignup ? ' btn-primary' : ''}`}
              style={{ textDecoration: 'none' }}
              onClick={() => setError('')}
            >
              Create Account
            </Link>
          </div>

          {error && (
            <div className="banner error" role="alert" style={{ marginBottom: '1rem' }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="stack">
            {isSignup && (
              <div className="field">
                <label htmlFor="auth-page-name">Full name</label>
                <input
                  id="auth-page-name"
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
              <label htmlFor="auth-page-email">Email</label>
              <input
                id="auth-page-email"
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
              <label htmlFor="auth-page-password">Password</label>
              <input
                id="auth-page-password"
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

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: '0.25rem' }}>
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

          <p className="auth-switch">
            {isSignup ? (
              <>
                Already have an account? <Link to="/login">Sign in</Link>
              </>
            ) : (
              <>
                New to YearLens? <Link to="/register">Create an account</Link>
              </>
            )}
          </p>
        </section>
      </main>
    </div>
  );
}
