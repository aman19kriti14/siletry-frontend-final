import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import AuthShell from '../components/AuthShell';
import type { AuthResponse } from '../api/types';

const SHOW_SSO = import.meta.env.VITE_SHOW_SSO === 'true';

export default function Login() {
  const { login } = useAuth();
  const { toast, error } = useToast();
  const nav = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const done = (r: AuthResponse) => nav(r.clinic.live ? '/' : '/setup', { replace: true });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return setProblem('Enter your email or mobile and password.');
    setProblem('');
    setBusy(true);
    try {
      done(await login(identifier, password, remember));
    } catch (err) {
      error(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell topRight={<><span className="muted">New to Siletry?</span><Link className="btn btn-outline" to="/signup">Create an account</Link></>}>
      <div className="col gap-20">
        <div>
          <h1 className="auth2-title">Sign in to your clinic</h1>
        </div>
        <form className="col gap-20" onSubmit={submit} noValidate>
          <div className="field">
            <label>Email or mobile</label>
            <input className="input input-lg" autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username" />
          </div>
          <div className="field">
            <div className="row">
              <label>Password</label>
              <Link className="link-btn right" to={`/forgot-password${identifier ? `?id=${encodeURIComponent(identifier)}` : ''}`}>Forgot password?</Link>
            </div>
            <div className="input-suffix">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          <label className="row" style={{ cursor: 'pointer', fontSize: 15 }}>
            <input type="checkbox" className="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in on this computer for 30 days
          </label>
          {problem && <div className="banner warn">{problem}</div>}
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        {SHOW_SSO && (
          <>
            <div className="or"><span>OR</span></div>
            <div className="grid-2">
              <button className="btn btn-outline btn-xl sso" onClick={() => toast('Google sign-in is coming soon')}><span className="g">G</span> Google</button>
              <button className="btn btn-outline btn-xl sso" onClick={() => toast('Hospital SSO is coming soon')}><Building2 /> Hospital SSO</button>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
}
