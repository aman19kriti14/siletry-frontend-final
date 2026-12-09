import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, Inbox as InboxIcon } from 'lucide-react';
import type { AppointmentStatus, BookedBy, ConversationState } from '../api/types';
import { BOOKED_BY_LABEL, STATUS_LABEL } from '../lib/format';

export function Spinner() {
  return <div className="spinner" />;
}

export function Loading() {
  return (
    <div className="center-pad">
      <Spinner />
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="banner error">
      <span className="grow">{message}</span>
      {onRetry && (
        <button className="btn btn-sm btn-danger" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <div className="empty">
      {icon ?? <InboxIcon />}
      <div>{text}</div>
    </div>
  );
}

/** Open dialogs, so only the top one reacts to Escape and the page stays locked until the last closes. */
let openModals = 0;

export function Modal({
  title, sub, onClose, children, footer, wide,
}: {
  title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const depth = useRef(0);

  useEffect(() => {
    depth.current = ++openModals;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const returnFocus = document.activeElement as HTMLElement | null;
    // Focus the first field (or the dialog itself) so keyboard users land inside it
    const first = box.current?.querySelector<HTMLElement>('input, select, textarea');
    (first ?? box.current)?.focus({ preventScroll: true });
    return () => {
      openModals--;
      if (openModals === 0) document.body.style.overflow = prevOverflow;
      returnFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && depth.current === openModals) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} tabIndex={-1} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-grip" aria-hidden />
        <div className="modal-head">
          <div className="grow">
            <h2>{title}</h2>
            {sub && <div className="sub">{sub}</div>}
          </div>
          <button className="icon-btn x" onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="toggle" style={disabled ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span className="knob" />
    </label>
  );
}

export function Avatar({ text, tone, size }: { text?: string; tone?: 'peach'; size?: 'sm' | 'lg' | 'xl' }) {
  return <div className={`avatar ${tone ?? ''} ${size ?? ''}`}>{text || '?'}</div>;
}

export function StatusPill({ status, emergency }: { status: AppointmentStatus; emergency?: boolean }) {
  if (emergency && status !== 'SEEN' && status !== 'CANCELLED') {
    return <span className="pill pill-red"><span className="d" />Emergency</span>;
  }
  const cls: Record<AppointmentStatus, string> = {
    CONFIRMED: 'pill-green', WAITING: 'pill-amber', IN_CONSULT: 'pill-teal', SEEN: 'pill-gray',
    NO_SHOW: 'pill-red', CANCELLED: 'pill-gray',
  };
  return <span className={`pill ${cls[status]}`}><span className="d" />{STATUS_LABEL[status]}</span>;
}

export function BookedByPill({ by }: { by: BookedBy }) {
  if (by === 'SILETRY') return <span className="pill pill-teal"><span className="d" />Siletry</span>;
  return <span className="pill pill-gray">{BOOKED_BY_LABEL[by]}</span>;
}

export function ConvStatePill({ state, emergency }: { state: ConversationState; emergency: boolean }) {
  if (emergency) return <span className="pill pill-red pill-sm">Emergency</span>;
  switch (state) {
    case 'NEEDS_YOU': return <span className="pill pill-amber pill-sm">Needs you</span>;
    case 'YOU_REPLIED': return <span className="pill pill-peach pill-sm">You replied</span>;
    case 'BOT': return <span className="pill pill-teal pill-sm">Siletry replying</span>;
    default: return <span className="pill pill-green pill-sm">Handled</span>;
  }
}

/** Colored left edge for appointment rows. */
export function statusAccent(status: AppointmentStatus, emergency: boolean): string {
  if (emergency && status !== 'SEEN') return '#c2402f';
  switch (status) {
    case 'WAITING': return '#c98a2b';
    case 'IN_CONSULT': return '#1A6650';
    case 'NO_SHOW': return '#a45a50';
    case 'CANCELLED': return '#cfc9bf';
    case 'SEEN': return '#b8c3be';
    default: return '#3f7a4f';
  }
}

const MINUTES = ['00', '15', '30', '45'];
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function parseTime(v: string) {
  const [hh, mm] = (v || '09:00').slice(0, 5).split(':').map(Number);
  return { h12: hh % 12 === 0 ? 12 : hh % 12, m: String(mm).padStart(2, '0'), pm: hh >= 12 };
}

function toValue(h12: number, m: string, pm: boolean) {
  const h = (h12 % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m}`;
}

/** "9:30 am" */
export function timeLabel(v: string) {
  const t = parseTime(v);
  return `${t.h12}:${t.m} ${t.pm ? 'pm' : 'am'}`;
}

/**
 * Time picker: hour, then :00/:15/:30/:45, then am/pm. No long lists.
 * Value is "HH:mm" (24-hour).
 */
export function TimeSelect({ value, onChange, disabled, style }: {
  value: string; onChange: (v: string) => void; disabled?: boolean; style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const t = parseTime(value);
  const minute = MINUTES.includes(t.m) ? t.m : t.m; // an odd saved minute still shows as-is

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const w = 264, h = 250;
    const left = Math.min(r.left, window.innerWidth - w - 12);
    const top = r.bottom + 6 + h > window.innerHeight ? Math.max(12, r.top - h - 6) : r.bottom + 6;
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    place();
    const close = (e: MouseEvent) => {
      if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const move = () => place();
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', move, true);
    window.addEventListener('resize', move);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', move, true);
      window.removeEventListener('resize', move);
    };
  }, [open]);

  const set = (h12: number, m: string, pm: boolean) => onChange(toValue(h12, m, pm));

  return (
    <>
      <button type="button" ref={btn} className="select time-btn" style={{ width: 130, ...style }} disabled={disabled}
        onClick={() => setOpen((o) => !o)}>
        {value ? timeLabel(value) : 'Set time'}
      </button>
      {open && createPortal(
        <div ref={pop} className="time-pop" style={{ top: pos.top, left: pos.left }}>
          <div className="time-hours">
            {HOURS.map((h) => (
              <button type="button" key={h} className={h === t.h12 ? 'on' : ''} onClick={() => set(h, minute, t.pm)}>{h}</button>
            ))}
          </div>
          <div className="time-mins">
            {MINUTES.map((m) => (
              <button type="button" key={m} className={m === t.m ? 'on' : ''} onClick={() => set(t.h12, m, t.pm)}>:{m}</button>
            ))}
          </div>
          <div className="time-ampm">
            <button type="button" className={!t.pm ? 'on' : ''} onClick={() => set(t.h12, minute, false)}>am</button>
            <button type="button" className={t.pm ? 'on' : ''} onClick={() => set(t.h12, minute, true)}>pm</button>
            <button type="button" className="done" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
