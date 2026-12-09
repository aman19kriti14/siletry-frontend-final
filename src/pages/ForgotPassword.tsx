import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { ApiError } from '../api/client';
import AuthShell, { CodeInput, CodeSentHeading, FieldError, TestCodeBanner, messageOf } from '../components/AuthShell';
import { useCountdown } from '../lib/useCountdown';
import type { OtpTicket } from '../api/types';

type Errors = { id?: string; noAccount?: boolean; code?: string; pw?: string; pw2?: string; form?: string };

/** Forgot password: email or mobile → emailed code → new password → signed in. */
export default function ForgotPassword() {
  const { forgotPassword, resetPassword, resend } = useAuth();
  const { toast } = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [identifier, setIdentifier] = useState(params.get('id') ?? '');
  const [ticket, setTicket] = useState<OtpTicket | null>(null);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const timer = useCountdown(0);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return setErr({ id: 'Enter your email or mobile number.' });
    setErr({});
    setBusy(true);
    try {
      const t = await forgotPassword(identifier.trim());
      setTicket(t);
      setCode('');
      timer.reset(t.resendInSeconds);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setErr({ id: 'No account uses this email or mobile number.', noAccount: true });
      else setErr({ id: messageOf(e) });
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    const next: Errors = {};
    if (code.length !== 6) next.code = 'Enter the 6-digit code from the email.';
    if (pw.length < 8) next.pw = 'Use at least 8 characters.';
    else if (pw !== pw2) next.pw2 = "The passwords don't match.";
    setErr(next);
    if (next.code || next.pw || next.pw2) return;
    setBusy(true);
    try {
      const r = await resetPassword(ticket.ticket, code, pw);
      toast("Password changed. You're signed in.");
      nav(r.clinic.live ? '/' : '/setup', { replace: true });
    } catch (e) {
      const m = messageOf(e);
      // Code problems (wrong, expired, too many tries) belong under the code box
      if (/code|tries|expired|start again/i.test(m)) setErr({ code: m });
      else if (/password/i.test(m)) setErr({ pw: m });
      else setErr({ form: m });
    } finally {
      setBusy(false);
    }
  };

  const again = async () => {
    if (!ticket) return;
    try {
      const t = await resend(ticket.ticket);
      setTicket(t);
      setCode('');
      setErr({});
      timer.reset(t.resendInSeconds);
      toast('New code sent');
    } catch (e) {
      setErr({ code: messageOf(e) });
    }
  };

  return (
    <AuthShell topRight={<><span className="muted">Remembered it?</span><Link className="btn btn-outline" to="/login">Sign in</Link></>}>
      {!ticket ? (
        <form className="col gap-20" onSubmit={send} noValidate>
          <Link className="link-btn" style={{ alignSelf: 'flex-start' }} to="/login"><ArrowLeft size={16} /> Back to sign in</Link>
          <h1 className="auth2-title">Reset your password</h1>
          <div className="field">
            <label>Email or mobile</label>
            <input className={`input input-lg ${err.id ? 'invalid' : ''}`} autoFocus value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); setErr({}); }} autoComplete="username" />
            <FieldError>
              {err.id}
              {err.noAccount && <> <Link to="/signup">Create an account</Link></>}
            </FieldError>
          </div>
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Sending code…' : 'Send code'}</button>
        </form>
      ) : (
        <form className="col gap-20" onSubmit={save} noValidate>
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setTicket(null); setErr({}); }}><ArrowLeft size={16} /> Back</button>
          <CodeSentHeading ticket={ticket} />
          <TestCodeBanner code={ticket.devCode} />
          <div className="field">
            <CodeInput value={code} onChange={(v) => { setCode(v); setErr({ ...err, code: undefined }); }} invalid={!!err.code} />
            <FieldError>{err.code}</FieldError>
          </div>
          <div className="row muted">
            {timer.left > 0 ? <span>Didn't get it? Resend in {timer.label}</span> : <button type="button" className="link-btn" onClick={again}>Resend code</button>}
          </div>
          <div className="field">
            <label>New password</label>
            <div className={`input-suffix ${err.pw ? 'invalid' : ''}`}>
              <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => { setPw(e.target.value); setErr({ ...err, pw: undefined }); }} autoComplete="new-password" />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
            </div>
            <FieldError>{err.pw}</FieldError>
          </div>
          <div className="field">
            <label>Type it again</label>
            <input className={`input input-lg ${err.pw2 ? 'invalid' : ''}`} type={show ? 'text' : 'password'} value={pw2}
              onChange={(e) => { setPw2(e.target.value); setErr({ ...err, pw2: undefined }); }} autoComplete="new-password" />
            <FieldError>{err.pw2}</FieldError>
          </div>
          <FieldError>{err.form}</FieldError>
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Saving…' : 'Save password and sign in'}</button>
        </form>
      )}
    </AuthShell>
  );
}
