import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { ApiError } from '../api/client';
import AuthShell, { FieldError, messageOf } from '../components/AuthShell';
import type { AuthResponse } from '../api/types';

const SHOW_SSO = import.meta.env.VITE_SHOW_SSO === 'true';

type Errors = { id?: string; password?: string; form?: string };

export default function Login() {
  const { login } = useAuth();
  const { toast } = useToast();
  const nav = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Errors>({});

  const done = (r: AuthResponse) => nav(r.clinic.live ? '/' : '/setup', { replace: true });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!identifier.trim()) next.id = 'Enter your email or mobile number.';
    if (!password) next.password = 'Enter your password.';
    setErr(next);
    if (next.id || next.password) return;
    setBusy(true);
    try {
      done(await login(identifier.trim(), password, remember));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setErr({ password: 'Wrong email, mobile or password.' });
      else setErr({ form: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell topRight={<><span className="muted">New to Siletry?</span><Link className="btn btn-outline" to="/signup">Create an account</Link></>}>
      <div className="col gap-20">
        <h1 className="auth2-title">Sign in to your clinic</h1>
        <form className="col gap-20" onSubmit={submit} noValidate>
          <div className="field">
            <label>Email or mobile</label>
            <input className={`input input-lg ${err.id ? 'invalid' : ''}`} autoFocus value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setErr({ ...err, id: undefined }); }} autoComplete="username" />
            <FieldError>{err.id}</FieldError>
          </div>
          <div className="field">
            <div className="row">
              <label>Password</label>
              <Link className="link-btn right" to={`/forgot-password${identifier ? `?id=${encodeURIComponent(identifier)}` : ''}`}>Forgot password?</Link>
            </div>
            <div className={`input-suffix ${err.password ? 'invalid' : ''}`}>
              <input type={show ? 'text' : 'password'} value={password}
                onChange={(e) => { setPassword(e.target.value); setErr({ ...err, password: undefined }); }} autoComplete="current-password" />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
            </div>
            <FieldError>{err.password}</FieldError>
          </div>
          <label className="row" style={{ cursor: 'pointer', fontSize: 15 }}>
            <input type="checkbox" className="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Keep me signed in on this computer for 30 days
          </label>
          <FieldError>{err.form}</FieldError>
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
