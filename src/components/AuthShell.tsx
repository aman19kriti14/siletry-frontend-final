import type { ReactNode } from 'react';
import { CheckCircle2, Clock, Languages, Sparkles } from 'lucide-react';
import Logo from './Logo';

/** Two-column frame for sign in / sign up: story on the left, form on the right. */
const SITE = (import.meta.env.VITE_SITE_URL || 'https://siletry.com').replace(/\/$/, '');

export default function AuthShell({ topRight, children }: { topRight: ReactNode; children: ReactNode }) {
  const now = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  return (
    <div className="auth2">
      <div className="auth2-side">
        <a href={SITE} aria-label="Siletry home" style={{ alignSelf: 'flex-start' }}><Logo size={34} tone="dark" /></a>
        <div className="auth2-story">
          <h1>The front desk that <span className="hl">never closes.</span></h1>
          <p>Siletry is the AI receptionist on your clinic's WhatsApp. It books appointments, runs the waiting-room queue, and sends reminders and follow-ups, even when the clinic is closed.</p>
          <div className="demo-chat" aria-hidden="true">
            <div className="demo-head"><span className="dot" /> Your clinic · {now} · clinic closed</div>
            <div className="demo-in">Doctor available tomorrow evening?</div>
            <div className="demo-out">Yes. Dr. Rao has 5:30 pm and 6:15 pm free tomorrow. Which suits you?</div>
            <div className="demo-in">5:30 ಸರಿ</div>
            <div className="demo-foot"><CheckCircle2 size={17} /> Booked · reminder set</div>
          </div>
        </div>
        <div className="auth2-perks">
          <span><Languages size={18} /> English, हिन्दी, ಕನ್ನಡ</span>
          <span><Clock size={18} /> Replies 24/7</span>
          <span><Sparkles size={18} /> Setup is free</span>
        </div>
      </div>
      <div className="auth2-main">
        <div className="auth2-top">
          <a className="auth2-home" href={SITE}><Logo size={26} /></a>
          {topRight}
        </div>
        <div className="auth2-form">{children}</div>
        <div className="auth2-footer">
          <span>© {new Date().getFullYear()} Gatistack Technologies</span>
          <span className="right row gap-16">
            <a href="mailto:hello@siletry.com">Help</a>
            <a href={`${SITE}/privacy`}>Privacy</a>
            <a href={`${SITE}/terms`}>Terms</a>
          </span>
        </div>
      </div>
    </div>
  );
}

/** One wide box for a 6-digit code. Submits itself when full. */
export function CodeInput({ value, onChange, onComplete, invalid }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; invalid?: boolean }) {
  return (
    <input
      className={`code-input ${invalid ? 'invalid' : ''}`}
      autoFocus
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="••••••"
      value={value}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, '').slice(0, 6);
        onChange(v);
        if (v.length === 6) onComplete?.(v);
      }}
    />
  );
}

export function TestCodeBanner({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <div className="banner warn">
      Test mode: email isn't set up, so here's your code: <b style={{ letterSpacing: 2 }}>{code}</b>
    </div>
  );
}

/** "Check your email" + where the code went. */
export function CodeSentHeading({ ticket }: { ticket: { channel?: string; sentTo?: string; maskedPhone?: string; expiresInSeconds: number } }) {
  const where = ticket.channel === 'WHATSAPP' ? 'WhatsApp' : ticket.channel === 'BOTH' ? 'email or WhatsApp' : 'email';
  return (
    <div>
      <h1 className="auth2-title">Check your {where}</h1>
      <p className="auth2-sub">
        We sent a 6-digit code to {ticket.sentTo || ticket.maskedPhone}. It expires in {Math.round(ticket.expiresInSeconds / 60)} minutes.
      </p>
    </div>
  );
}

/** Red message under a field. */
export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <div className="field-error" role="alert">{children}</div>;
}

/** Turns a server error into a readable message. */
export function messageOf(e: unknown): string {
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.';
}
