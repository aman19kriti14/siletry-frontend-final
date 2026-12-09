import { useState } from 'react';
import { BellRing, ChevronsUp, SkipForward, UserPlus, CheckCircle2, UserX, Printer } from 'lucide-react';
import { api } from '../api/client';
import type { AppointmentRow, Doctor, PatientRow, QueueView } from '../api/types';
import { useFetch } from '../lib/useFetch';
import { useToast } from '../lib/toast';
import { Modal, Toggle } from './ui';
import { qs } from '../api/client';
import { useAuth } from '../lib/auth';
import { printToken } from '../lib/printToken';

/** Live lobby queue per doctor: who's in, who's waiting, and the Call next button. */
export default function QueuePanel({ onChanged }: { onChanged: () => void }) {
  const { data, reload } = useFetch<QueueView[]>('/api/queue', { pollMs: 15000 });
  const { clinic } = useAuth();
  const { toast, error } = useToast();
  const [walkIn, setWalkIn] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);

  const act = async (fn: () => Promise<unknown>, msg?: string, doctorId?: number) => {
    if (doctorId) setBusy(doctorId);
    try {
      await fn();
      if (msg) toast(msg);
      reload();
      onChanged();
    } catch (e) {
      error(e);
    } finally {
      setBusy(null);
    }
  };

  /** First miss: back in line + WhatsApp nudge. Second miss: no-show. The server calls the next patient either way. */
  const notHere = async (appointmentId: number, token: number | null | undefined, doctorId: number) => {
    setBusy(doctorId);
    try {
      const v = await api.post<QueueView>(`/api/queue/appointments/${appointmentId}/not-here`);
      const requeued = v.waiting.some((w) => w.appointmentId === appointmentId);
      const called = v.current ? ` Called #${v.current.tokenNumber}.` : '';
      toast(requeued
        ? `#${token} messaged to come to the desk. They're next in line.${called}`
        : `#${token} marked as no-show (missed twice).${called}`);
      reload();
      onChanged();
    } catch (e) {
      error(e);
    } finally {
      setBusy(null);
    }
  };

  const queues = (data ?? []).filter((q) => q.current || q.waiting.length || q.seenToday);

  return (
    <>
      <div className="row mb-16">
        <h3 style={{ fontSize: 18 }}>Lobby queue</h3>
        <span className="muted" style={{ fontSize: 13.5 }}>Tap Call next when you call a name. Patients get told on WhatsApp.</span>
        <button className="btn btn-primary right" onClick={() => setWalkIn(true)}><UserPlus /> Give token</button>
      </div>
      {queues.length === 0 ? (
        <div className="card card-pad muted mb-24">Nobody has checked in yet today. Tap Give token when a patient comes to the desk, or check in a booked patient from the list below.</div>
      ) : (
        <div className="queue-grid">
          {queues.map((q) => (
            <div key={q.doctorId} className="card queue-card">
              <div className="row">
                <b style={{ fontSize: 16 }}>{q.doctorName}</b>
                <span className="muted" style={{ fontSize: 13 }}>~{q.avgConsultMinutes} min each · {q.seenToday} seen</span>
              </div>
              {q.stale && <div className="banner warn mt-8" style={{ padding: '8px 12px' }}>No one has been called in a while. Still with #{q.current?.tokenNumber}?</div>}
              <div className="now">
                {q.current ? (
                  <>
                    <div className="token">#{q.current.tokenNumber}</div>
                    <div className="grow">
                      <div style={{ fontWeight: 600 }}>{q.current.patientName}</div>
                      <div className="muted" style={{ fontSize: 13 }}>With the doctor now{q.current.reason ? ` · ${q.current.reason}` : ''}</div>
                    </div>
                    <button
                      className="btn btn-sm btn-plain"
                      title="Called but didn't come in"
                      disabled={busy === q.doctorId}
                      onClick={() => notHere(q.current!.appointmentId, q.current!.tokenNumber, q.doctorId)}
                    >
                      <UserX /> Not here
                    </button>
                    {q.waiting.length === 0 && (
                      <button className="btn btn-sm btn-plain" onClick={() => act(() => api.post(`/api/queue/appointments/${q.current!.appointmentId}/done`), 'Marked as seen')}>
                        <CheckCircle2 /> Done
                      </button>
                    )}
                  </>
                ) : (
                  <div className="muted">Nobody with the doctor right now</div>
                )}
              </div>
              <div className="queue-list">
                {q.waiting.length === 0 && <div className="muted" style={{ padding: '6px 0' }}>No one waiting</div>}
                {q.waiting.map((w) => (
                  <div key={w.appointmentId} className="queue-item">
                    <span className="tk">#{w.tokenNumber}</span>
                    <div className="grow">
                      <div className="row gap-8">
                        <span style={{ fontWeight: 600 }}>{w.patientName}</span>
                        {w.emergency && <span className="pill pill-red pill-sm">Emergency</span>}
                        {w.bookedBy === 'WALK_IN' && <span className="pill pill-gray pill-sm">Walk-in</span>}
                      </div>
                      <div className="muted" style={{ fontSize: 12.5 }}>Waiting {w.waitedMinutes} min · in ~{w.etaMinutes} min</div>
                    </div>
                    <button className="icon-btn" title="Print token slip" onClick={() => printToken({ clinicName: clinic?.name, token: w.tokenNumber, patientName: w.patientName, doctorName: q.doctorName, ahead: w.position - 1 })}><Printer /></button>
                    <button className="icon-btn" title="Move to front" onClick={() => act(() => api.post(`/api/queue/appointments/${w.appointmentId}/move-to-front`))}><ChevronsUp /></button>
                    <button className="icon-btn" title="Stepped out: move to end" onClick={() => act(() => api.post(`/api/queue/appointments/${w.appointmentId}/skip`), 'Moved to the end of the line')}><SkipForward /></button>
                  </div>
                ))}
              </div>
              <button
                className="btn btn-primary mt-12"
                style={{ width: '100%' }}
                disabled={busy === q.doctorId || (!q.current && q.waiting.length === 0)}
                onClick={() => act(() => api.post(`/api/queue/doctors/${q.doctorId}/call-next`),
                  q.waiting.length ? `Called #${q.waiting[0].tokenNumber}. They've been told on WhatsApp.` : 'Marked as seen', q.doctorId)}
              >
                <BellRing /> Call next{q.waiting.length ? ` (#${q.waiting[0].tokenNumber})` : ''}
              </button>
            </div>
          ))}
        </div>
      )}
      {walkIn && <WalkInModal onClose={() => setWalkIn(false)} onDone={() => { setWalkIn(false); reload(); onChanged(); }} />}
    </>
  );
}

function WalkInModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { clinic } = useAuth();
  const { data: doctors } = useFetch<Doctor[]>('/api/doctors');
  const active = (doctors ?? []).filter((d) => d.active);
  const [doctorId, setDoctorId] = useState<number | ''>('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [picked, setPicked] = useState<PatientRow | null>(null);
  const [matches, setMatches] = useState<PatientRow[]>([]);
  const [reason, setReason] = useState('');
  const [emergency, setEmergency] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<AppointmentRow | null>(null);
  const [fieldError, setFieldError] = useState('');
  const { error } = useToast();

  const digits = phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const phoneOk = digits.length === 0 || /^[6-9]\d{9}$/.test(digits);
  const docId = doctorId || (active.length === 1 ? active[0].id : '');

  // Look up registered patients as the receptionist types a name or a full mobile number
  const lookup = async (q: string) => {
    if (q.trim().length < 3) return setMatches([]);
    try {
      const rows = await api.get<PatientRow[]>('/api/search' + qs({ q }));
      setMatches(rows.filter((p) => p.phone).slice(0, 5));
    } catch {
      setMatches([]);
    }
  };

  const onName = (v: string) => {
    setName(v);
    setPicked(null);
    setFieldError('');
    lookup(v);
  };
  const onPhone = (v: string) => {
    setPhone(v);
    setPicked(null);
    setFieldError('');
    const d = v.replace(/\D/g, '');
    if (d.length >= 10) lookup(d.slice(-10));
    else if (!name.trim()) setMatches([]);
  };
  const pick = (p: PatientRow) => {
    setPicked(p);
    setName(p.name);
    setPhone(p.phone.replace(/^\+91\s*/, ''));
    setMatches([]);
  };

  const reset = () => {
    setDone(null);
    setName('');
    setPhone('');
    setPicked(null);
    setMatches([]);
    setReason('');
    setEmergency(false);
    setFieldError('');
  };

  const submit = async () => {
    if (!name.trim() && !picked) return setFieldError('Write the patient\'s name');
    if (!phoneOk) return setFieldError('Mobile number should be 10 digits. Leave it empty if they have no phone.');
    if (!docId) return setFieldError('Choose the doctor');
    setSaving(true);
    try {
      const row = await api.post<AppointmentRow>('/api/queue/walk-in', {
        patientId: picked?.id,
        name: name.trim(),
        phone: picked ? undefined : digits || undefined,
        doctorId: docId, reason, emergency,
      });
      setDone(row);
      onDone();
    } catch (e) {
      error(e);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    const doctor = active.find((d) => d.id === done.doctorId);
    const slip = { clinicName: clinic?.name, token: done.tokenNumber, patientName: done.patientName, doctorName: doctor?.name ?? done.doctorName };
    return (
      <Modal
        title="Token given"
        onClose={onClose}
        footer={
          <>
            <button className="btn btn-plain" onClick={onClose}>Close</button>
            <button className="btn btn-outline" onClick={() => printToken(slip)}><Printer /> Print slip</button>
            <button className="btn btn-primary" onClick={reset}><UserPlus /> Next patient</button>
          </>
        }
      >
        <div className="token-done">
          <div className="muted">Token number</div>
          <div className="big">#{done.tokenNumber}</div>
          <div style={{ fontSize: 18, fontWeight: 600 }}>{done.patientName}</div>
          <div className="muted">{slip.doctorName}</div>
          <div className="muted mt-12" style={{ fontSize: 14 }}>
            {digits || picked ? 'Token also sent on WhatsApp.' : 'No phone, so write the token on a slip or print it.'}
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title="Give a token"
      sub="For patients at the desk. Only the name and doctor are needed."
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-plain" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary btn-lg" disabled={saving} onClick={submit}>Give token</button>
        </>
      }
    >
      <div className="col gap-16">
        <div className="field">
          <label>Patient name</label>
          <input className="input input-lg" value={name} onChange={(e) => onName(e.target.value)} placeholder="Ramesh Kumar" autoComplete="off" />
        </div>
        <div className="field">
          <label>Mobile number <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
          <div className="input-prefix"><span>+91</span><input inputMode="numeric" value={phone} onChange={(e) => onPhone(e.target.value)} placeholder="98765 43210" autoComplete="off" /></div>
          <div className="muted" style={{ fontSize: 13 }}>Leave empty if they have no phone. With a number they get the token on WhatsApp.</div>
        </div>
        {!picked && matches.length > 0 && (
          <div className="match-list">
            <div className="muted" style={{ fontSize: 13 }}>Already registered? Tap to use their record:</div>
            {matches.map((p) => (
              <button key={p.id} type="button" className="match" onClick={() => pick(p)}>
                <b>{p.name}</b><span className="muted">{p.phone}</span>
              </button>
            ))}
          </div>
        )}
        {picked && <div className="banner info" style={{ padding: '8px 12px' }}>Using {picked.name}'s record ({picked.phone}).</div>}
        {active.length > 1 && (
          <div className="field">
            <label>Doctor</label>
            <div className="chip-group">
              {active.map((d) => (
                <button key={d.id} type="button" className={`chip chip-lg ${docId === d.id ? 'on' : ''}`} onClick={() => { setDoctorId(d.id); setFieldError(''); }}>{d.name}</button>
              ))}
            </div>
          </div>
        )}
        <div className="field"><label>Problem <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Fever" /></div>
        <div className="setting-row">
          <div className="txt"><b>Emergency</b><span>Goes to the front of the queue</span></div>
          <Toggle checked={emergency} onChange={setEmergency} />
        </div>
        {fieldError && <div className="banner warn" style={{ padding: '8px 12px' }}>{fieldError}</div>}
      </div>
    </Modal>
  );
}
