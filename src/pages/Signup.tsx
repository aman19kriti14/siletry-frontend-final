import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import AuthShell, { CodeInput, CodeSentHeading, FieldError, TestCodeBanner, messageOf } from '../components/AuthShell';
import { useCountdown } from '../lib/useCountdown';
import type { OtpTicket } from '../api/types';

const COUNTS: { label: string; value: number }[] = [
  { label: 'Just me', value: 1 }, { label: '2', value: 2 }, { label: '3', value: 3 }, { label: '4+', value: 4 },
];

type Field = 'name' | 'email' | 'phone' | 'password' | 'clinicName' | 'code' | 'form';
type Errors = Partial<Record<Field, string>>;

export default function Signup() {
  const { signupStart, signupVerify, resend } = useAuth();
  const { toast } = useToast();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', clinicName: '', doctorCount: 1, password: '' });
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState<Errors>({});
  const mobile = f.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const [ticket, setTicket] = useState<OtpTicket | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useCountdown(0);

  const set = (k: keyof typeof f, v: string | number) => {
    setF({ ...f, [k]: v });
    setErr({ ...err, [k]: undefined, form: undefined });
  };

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {};
    if (!f.name.trim()) next.name = 'Enter your name.';
    if (!f.email.trim()) next.email = 'Enter your email.';
    else if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) next.email = "This doesn't look like an email address.";
    if (!mobile) next.phone = 'Enter your mobile number.';
    else if (!/^[6-9]\d{9}$/.test(mobile)) next.phone = 'Enter a 10-digit Indian mobile number.';
    if (f.password.length < 8) next.password = 'Use at least 8 characters.';
    if (!f.clinicName.trim()) next.clinicName = 'Enter the clinic name.';
    setErr(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const t = await signupStart({ ...f, phone: mobile });
      setTicket(t);
      setCode('');
      timer.reset(t.resendInSeconds);
    } catch (e) {
      const m = messageOf(e);
      if (/email/i.test(m)) setErr({ email: m });
      else if (/mobile|phone/i.test(m)) setErr({ phone: m });
      else if (/password/i.test(m)) setErr({ password: m });
      else setErr({ form: m });
    } finally {
      setBusy(false);
    }
  };

  const verify = async (c = code) => {
    if (!ticket) return;
    if (c.length !== 6) return setErr({ code: 'Enter the 6-digit code from the email.' });
    setBusy(true);
    try {
      await signupVerify(ticket.ticket, c);
      nav('/setup', { replace: true });
    } catch (e) {
      setErr({ code: messageOf(e) });
      setCode('');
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

  const signInLink = err.email && /already/i.test(err.email) ? <> <Link to="/login">Sign in</Link></> : null;
  const signInLinkPhone = err.phone && /already/i.test(err.phone) ? <> <Link to="/login">Sign in</Link></> : null;

  return (
    <AuthShell topRight={<><span className="muted">Already have an account?</span><Link className="btn btn-outline" to="/login">Sign in</Link></>}>
      {!ticket ? (
        <form className="col gap-20" onSubmit={start} noValidate>
          <div>
            <div className="step-kicker">Step 1 of 2 · Your account</div>
            <h1 className="auth2-title">Set up Siletry for your clinic</h1>
          </div>
          <div className="field">
            <label>Your full name</label>
            <input className={`input input-lg ${err.name ? 'invalid' : ''}`} value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
            <FieldError>{err.name}</FieldError>
          </div>
          <div className="field">
            <label>Work email</label>
            <input className={`input input-lg ${err.email ? 'invalid' : ''}`} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
            <FieldError>{err.email}{signInLink}</FieldError>
          </div>
          <div className="field">
            <label>Your mobile (WhatsApp)</label>
            <div className={`input-prefix lg ${err.phone ? 'invalid' : ''}`}><span>+91</span><input inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel-national" /></div>
            <FieldError>{err.phone}{signInLinkPhone}</FieldError>
          </div>
          <div className="field">
            <label>Create a password</label>
            <div className={`input-suffix ${err.password ? 'invalid' : ''}`}>
              <input type={showPw ? 'text' : 'password'} value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
              <button type="button" onClick={() => setShowPw((s) => !s)}>{showPw ? 'Hide' : 'Show'}</button>
            </div>
            <FieldError>{err.password}</FieldError>
          </div>
          <div className="field">
            <label>Clinic name</label>
            <input className={`input input-lg ${err.clinicName ? 'invalid' : ''}`} value={f.clinicName} onChange={(e) => set('clinicName', e.target.value)} autoComplete="organization" />
            <FieldError>{err.clinicName}</FieldError>
          </div>
          <div className="field">
            <label>Doctors at the clinic</label>
            <div className="choice-row">
              {COUNTS.map((c) => (
                <button type="button" key={c.value} className={`choice ${f.doctorCount === c.value ? 'on' : ''}`} onClick={() => set('doctorCount', c.value)}>{c.label}</button>
              ))}
            </div>
          </div>
          <FieldError>{err.form}</FieldError>
          <button className="btn btn-primary btn-xl" disabled={busy}>{busy ? 'Sending code…' : 'Continue'}</button>
          <p className="muted" style={{ textAlign: 'center' }}>By continuing you agree to the <a href="#">Terms</a> and <a href="#">Privacy policy</a>.</p>
        </form>
      ) : (
        <div className="col gap-20">
          <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => { setTicket(null); setErr({}); }}><ArrowLeft size={16} /> Change details</button>
          <div className="step-kicker">Step 2 of 2 · Verify</div>
          <CodeSentHeading ticket={ticket} />
          <TestCodeBanner code={ticket.devCode} />
          <div className="field">
            <CodeInput value={code} onChange={(v) => { setCode(v); setErr({}); }} onComplete={(v) => verify(v)} invalid={!!err.code} />
            <FieldError>{err.code}</FieldError>
          </div>
          <div className="row muted">
            {timer.left > 0 ? <span>Didn't get it? Resend in {timer.label}</span> : <button className="link-btn" onClick={again}>Resend code</button>}
          </div>
          <button className="btn btn-primary btn-xl" disabled={busy} onClick={() => verify()}>{busy ? 'Setting up…' : 'Verify and set up clinic'}</button>
        </div>
      )}
    </AuthShell>
  );
}
