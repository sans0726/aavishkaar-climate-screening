import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowRight, ArrowUpRight, CheckCircle2, Leaf, ShieldCheck, Sprout } from 'lucide-react';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import App from '../App';
import './auth.css';

type AuthMode = 'login' | 'signup' | 'forgot' | 'update';
type PageMode = 'landing' | 'auth';

const LOGO_PATH = '/aavishkaar-capital-logo.png';

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');
  const [page, setPage] = useState<PageMode>('landing');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!mounted) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setLoading(false);
    };

    void loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!mounted) return;
      setSession(currentSession);

      if (event === 'PASSWORD_RECOVERY') {
        setPage('auth');
        setMode('update');
        setMessage('Enter and confirm your new password below.');
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const clearMessages = () => {
    setError('');
    setMessage('');
  };

  const openAuth = (nextMode: AuthMode = 'login') => {
    clearMessages();
    setMode(nextMode);
    setPage('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    clearMessages();
    setSubmitting(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setSubmitting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessages();

    if ((mode === 'signup' || mode === 'update') && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if ((mode === 'signup' || mode === 'update') && password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signupError) throw signupError;

        if (!data.session) {
          setMessage('Account created. Check your email and verify your address before signing in.');
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } else if (mode === 'login') {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
      } else if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        setMessage('Password reset link sent. Please check your email.');
      } else if (mode === 'update') {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMessage('Your password has been updated successfully.');
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setShowConfirmPassword(false);
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) {
      setError(logoutError.message);
      return;
    }
    setSession(null);
    setMode('login');
    setPage('landing');
    clearMessages();
  };

  if (loading) {
    return <div className="auth-loading">Loading your workspace...</div>;
  }

  if (session && mode !== 'update') {
    return <App onLogout={handleLogout} />;
  }

  if (page === 'landing' && mode !== 'update') {
    return (
      <div className="landing-page">
        <header className="landing-header">
          <a className="landing-brand" href="#home" aria-label="Aavishkaar Capital home">
            <img src={LOGO_PATH} alt="Aavishkaar Capital" />
          </a>
          <nav className="landing-nav" aria-label="Main navigation">
            <a href="#about">About</a>
            <a href="#platform">Climate screening</a>
            <a href="#process">How it works</a>
          </nav>
          <button className="landing-login-link" onClick={() => openAuth('login')}>Sign in</button>
        </header>

        <main>
          <section className="landing-hero" id="home">
            <div className="landing-hero-copy">
              <p className="landing-eyebrow"><span /> AAVISHKAAR CAPITAL · CLIMATE SCREENING</p>
              <h1>Backing businesses.<br /><em>Building resilience.</em></h1>
              <p className="landing-lead">
                A dedicated workspace to support consistent climate screening across investment
                assessments, from initial checks to classification and review.
              </p>
              <div className="landing-actions">
                <button className="landing-primary" onClick={() => openAuth('login')}>
                  Get started <ArrowRight size={18} />
                </button>
                <a className="landing-secondary" href="#platform">Explore the platform <ArrowUpRight size={17} /></a>
              </div>
              <p className="landing-note">For authorised investment and impact teams.</p>
            </div>
            <div className="landing-hero-art" aria-label="Climate and business resilience illustration">
              <div className="art-orbit orbit-one" />
              <div className="art-orbit orbit-two" />
              <div className="art-sun" />
              <div className="art-hill hill-back" />
              <div className="art-hill hill-front" />
              <div className="art-leaf leaf-one"><Leaf size={58} /></div>
              <div className="art-leaf leaf-two"><Sprout size={76} /></div>
              <div className="art-stat"><strong>01</strong><span>Screen<br />with purpose</span></div>
            </div>
          </section>

          <section className="landing-intro" id="about">
            <div>
              <p className="landing-eyebrow">OUR APPROACH</p>
              <h2>We embolden entrepreneurs to chase large problems worth solving.</h2>
            </div>
            <p>
              Aavishkaar Capital describes its approach as backing entrepreneurs and embracing
              risk to create meaningful impact. This workspace supports the climate-risk and
              opportunity assessment that forms part of an investment team's review process.
            </p>
          </section>

          <section className="landing-platform" id="platform">
            <div className="platform-heading">
              <p className="landing-eyebrow">THE WORKSPACE</p>
              <h2>One structured process.<br /><em>Clearer climate decisions.</em></h2>
              <p>Bring key screening information together in a guided, reviewable workflow.</p>
            </div>
            <div className="landing-feature-grid">
              <article className="landing-feature">
                <span className="feature-icon"><ShieldCheck size={23} /></span>
                <h3>Structured screening</h3>
                <p>Work through exclusion, climate-positive and climate-risk checks in a consistent sequence.</p>
              </article>
              <article className="landing-feature">
                <span className="feature-icon"><Leaf size={23} /></span>
                <h3>Climate classification</h3>
                <p>Bring findings together to support a documented climate classification and rationale.</p>
              </article>
              <article className="landing-feature">
                <span className="feature-icon"><CheckCircle2 size={23} /></span>
                <h3>Review-ready records</h3>
                <p>Save assessments, track information gaps and prepare screening summaries for review.</p>
              </article>
            </div>
          </section>

          <section className="landing-process" id="process">
            <div>
              <p className="landing-eyebrow">HOW IT WORKS</p>
              <h2>From first check<br />to documented outcome.</h2>
            </div>
            <ol className="process-list">
              <li><span>01</span><div><strong>Capture deal information</strong><p>Record the company, sector, geography and business model.</p></div></li>
              <li><span>02</span><div><strong>Complete the climate screens</strong><p>Work through the guided questions and supporting references.</p></div></li>
              <li><span>03</span><div><strong>Review and save</strong><p>Record the classification, rationale, action points and assessment history.</p></div></li>
            </ol>
          </section>
        </main>

        <footer className="landing-footer">
          <img src={LOGO_PATH} alt="Aavishkaar Capital" />
          <span>Climate Screening Platform · Internal workspace</span>
          <a href="https://aavishkaarcapital.in/" target="_blank" rel="noreferrer">Visit Aavishkaar Capital <ArrowUpRight size={14} /></a>
        </footer>
      </div>
    );
  }

  const titles: Record<AuthMode, string> = {
    login: 'Welcome back',
    signup: 'Create your account',
    forgot: 'Reset your password',
    update: 'Choose a new password',
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <button className="auth-back-home" onClick={() => { clearMessages(); setPage('landing'); setMode('login'); }}>
          ← Back to home
        </button>
        <img src={LOGO_PATH} alt="Aavishkaar Capital" />
      </div>

      <section className="auth-card">
        <div className="auth-heading">
          <p className="auth-eyebrow">CLIMATE SCREENING WORKSPACE</p>
          <h1>{titles[mode]}</h1>
          <p>
            {mode === 'login' && 'Sign in to continue to your workspace.'}
            {mode === 'signup' && 'Register to access the climate screening platform.'}
            {mode === 'forgot' && 'We will email you a password reset link.'}
            {mode === 'update' && 'Your new password must be at least 8 characters.'}
          </p>
        </div>

        {error && <div className="auth-alert auth-error" role="alert">{error}</div>}
        {message && <div className="auth-alert auth-success" role="status">{message}</div>}

        {(mode === 'login' || mode === 'signup') && (
          <>
            <button type="button" className="auth-google-button" onClick={handleGoogleSignIn} disabled={submitting}>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.27 5.47-4.73 7.16l7.73 6C44.45 37.96 46.98 31.91 46.98 24.55Z" />
                <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.82l-7.73-6c-2.14 1.45-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
              </svg>
              Continue with Google
            </button>
            <div className="auth-divider"><span>OR CONTINUE WITH EMAIL</span></div>
          </>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <label>Full name
              <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name" autoComplete="name" required />
            </label>
          )}

          {mode !== 'update' && (
            <label>Email address
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" autoComplete="email" required />
            </label>
          )}

          {mode !== 'forgot' && (
            <label>{mode === 'update' ? 'New password' : 'Password'}
              <div className="auth-password-field">
                <input type={showPassword ? 'text' : 'password'} value={password}
                  onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'login' ? undefined : 8} required />
                <button type="button" className="auth-password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          )}

          {(mode === 'signup' || mode === 'update') && (
            <label>Confirm password
              <div className="auth-password-field">
                <input type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Enter your password again" autoComplete="new-password"
                  minLength={8} required />
                <button type="button" className="auth-password-toggle"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}>
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          )}

          {mode === 'login' && (
            <button type="button" className="auth-text-button auth-forgot"
              onClick={() => { clearMessages(); setMode('forgot'); }}>
              Forgot password?
            </button>
          )}

          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Please wait...' :
              mode === 'login' ? 'Sign in' :
              mode === 'signup' ? 'Create account' :
              mode === 'forgot' ? 'Send reset link' : 'Update password'}
          </button>
        </form>

        {mode === 'login' && <p className="auth-switch">Don't have an account?{' '}
          <button onClick={() => { clearMessages(); setMode('signup'); }}>Sign up</button></p>}
        {mode === 'signup' && <p className="auth-switch">Already have an account?{' '}
          <button onClick={() => { clearMessages(); setMode('login'); }}>Sign in</button></p>}
        {(mode === 'forgot' || mode === 'update') && <p className="auth-switch">
          <button onClick={() => { clearMessages(); setMode('login'); }}>Back to sign in</button></p>}
        <p className="auth-footer">AAVISHKAAR CAPITAL · CLIMATE CHANGE FRAMEWORK</p>
      </section>
    </div>
  );
}
