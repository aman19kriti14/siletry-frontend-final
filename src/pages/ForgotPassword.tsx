import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import AuthShell, { CodeInput, CodeSentHeading, TestCodeBanner } from '../components/AuthShell';
import { useCountdown } from '../lib/useCountdown';
import type { OtpTicket } from '../api/types';

/** Forgot password: email or mobile → emailed code → new password → signed in. */
export default function ForgotPassword() {
  const { forgotPassword, resetPassword, resend } = useAuth();
  const { toast, error } = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [identifier, setIdentifier] = useState(params.get('id') ?? '');
  const [ticket, setTicket] = useState<OtpTicket | null>(null);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useCountdown(0);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const t = await forgotPassword(identifier.trim());
      setTicket(t);
      setCode('');
      timer.reset(t.resendInSeconds);
    } catch (err) {
      error(err);
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket) return;
    if (code.length !== 6) return setProblem('Enter the 6-digit code from WhatsApp.');
    if (pw.length < 8) return setProblem('Choose a password of at least 8 characters.');
    if (pw !== pw2) return setProblem('The two passwords don\'t match.');
    setProblem('');
    setBusy(true);
    try {
      const r = await resetPassword(ticket.ticket, code, pw);
      toast('Password changed. You\'re signed in.');
      nav(r.clinic.live ? '/' : '/setup', { replace: true });
    } catch (err) {
      error(err);
    } finally {
      setBusy(false);
    }
  };

  const again = async () => {
    if (!ticket) return;
    try {
      const t = await resend(ticket.ticket);
      setTicket(t);
      timer.reset(t.resendInSeconds);
      toast('New code sent');
    } catch (err) {
      error(err);
    }
  };

  return (
    <AuthShell topRight={<><span className="muted">Remembered it?</span><Link className="btn btn-outline" to="/login">Sign in</Link></>}>
      {!ticket ? (
        <form className="col gap-20" onSubmit={send}>
          <Link className="link-btn" style={{ alignSelf: 'flex-start' }} to="/login"><ArrowLeft size={16} /> Back to sign in</Link>
          <div>
            <h1 className="auth2-title">Reset your password</h1>
            <p className="auth2-sub">Enter the email or mobile number you signed up with. We'll email you a code.</p>
          </div>
          <div className="field">
            <label>Email or mobile</label>
            <input className="input input-lg" required autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)}
              placeholder="anitha@nandiniclinic.in" autoComplete="username" />
          </div>
          <div className="banner info" style={{ alignItems: 'flex-start' }}>
            <MessageCircle size={20} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>No access to that email? Ask the clinic owner to set a new password for you in Settings → Team.</span>
          </div>
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Sending code…' : 'Send code'}</button>
        </form>
      ) : (
        <form className="col gap-20" onSubmit={save}>
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setTicket(null)}><ArrowLeft size={16} /> Back</button>
          <CodeSentHeading ticket={ticket} />
          <TestCodeBanner code={ticket.devCode} />
          <CodeInput value={code} onChange={setCode} />
          <div className="row muted">
            {timer.left > 0 ? <span>Didn't get it? Resend in {timer.label}</span> : <button type="button" className="link-btn" onClick={again}>Resend code</button>}
          </div>
          <div className="field">
            <label>New password</label>
            <div className="input-suffix">
              <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
              <button type="button" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          <div className="field">
            <label>Type it again</label>
            <input className="input input-lg" type={show ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
          </div>
          {problem && <div className="banner warn">{problem}</div>}
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Saving…' : 'Save password and sign in'}</button>
        </form>
      )}
    </AuthShell>
  );
}
