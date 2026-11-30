import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';

/**
 * Waiting-room TV. Open /display/<code> on any TV browser, tap once to turn on
 * sound, and it keeps itself up to date. No login: the code in the link is the key.
 */

type DisplayPatient = { token: number | null; name: string | null; emergency: boolean };
type DisplayDoctor = {
  doctorId: number;
  doctorName: string;
  current: DisplayPatient | null;
  calledAt: string | null;
  next: DisplayPatient[];
  waitingCount: number;
};
type DisplayView = { clinicName: string; nameMode: string; languages: string[]; doctors: DisplayDoctor[]; serverTime: string };

const POLL_MS = 4000;

export default function Display() {
  const { code = '' } = useParams();
  const [data, setData] = useState<DisplayView | null>(null);
  const [offline, setOffline] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [flash, setFlash] = useState<Record<number, number>>({});
  const [now, setNow] = useState(() => new Date());
  const lastTokens = useRef<Record<number, number | null> | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef(false);
  soundRef.current = soundOn;

  const announce = useCallback((d: DisplayDoctor, langs: string[]) => {
    if (!soundRef.current || !d.current?.token) return;
    chime(audio.current);
    if (!('speechSynthesis' in window)) return;
    const hindi = langs.includes('hi') || !langs.includes('en') || langs.length > 1;
    const who = d.current.name ? `${d.current.name}, ` : '';
    const text = hindi
      ? `${who}टोकन नंबर ${d.current.token}, ${d.doctorName} के पास जाइए।`
      : `${who}token number ${d.current.token}, please go to ${d.doctorName}.`;
    const say = () => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = hindi ? 'hi-IN' : 'en-IN';
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang);
      if (voice) u.voice = voice;
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    };
    // Say it twice; people miss the first one
    setTimeout(say, 700);
    setTimeout(say, 700 + 5500);
  }, []);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const v = await api.get<DisplayView>(`/api/public/display/${encodeURIComponent(code)}`);
        if (stop) return;
        setOffline(false);
        setData(v);
        const prev = lastTokens.current;
        const nextTokens: Record<number, number | null> = {};
        v.doctors.forEach((d) => {
          const t = d.current?.token ?? null;
          nextTokens[d.doctorId] = t;
          if (prev && t !== null && prev[d.doctorId] !== t) {
            setFlash((f) => ({ ...f, [d.doctorId]: Date.now() }));
            announce(d, v.languages);
          }
        });
        lastTokens.current = nextTokens;
      } catch (e) {
        if (stop) return;
        if ((e as { status?: number }).status === 404) setNotFound(true);
        else setOffline(true);
      }
      if (!stop) timer = setTimeout(load, POLL_MS);
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [code, announce]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  // Keep the TV screen awake where the browser allows it
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const get = () => nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    get();
    const onVis = () => document.visibilityState === 'visible' && get();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);

  const start = () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = audio.current ?? new Ctx();
      audio.current.resume();
      chime(audio.current);
    } catch {
      /* no audio on this device */
    }
    window.speechSynthesis?.getVoices();
    setSoundOn(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  if (notFound) {
    return (
      <div className="tv tv-center">
        <div className="tv-msg">This display link isn't valid any more.<br />Open Siletry → Settings → TV display to get the current link.</div>
      </div>
    );
  }
  if (!data) {
    return <div className="tv tv-center"><div className="tv-msg">{offline ? 'Connecting…' : 'Loading…'}</div></div>;
  }

  const cols = data.doctors.length <= 1 ? 1 : data.doctors.length <= 4 ? 2 : 3;

  return (
    <div className="tv">
      <header className="tv-head">
        <div className="tv-clinic">{data.clinicName}</div>
        <div className="tv-right">
          {offline && <span className="tv-offline">Reconnecting…</span>}
          <span className="tv-clock">{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
        </div>
      </header>

      {data.doctors.length === 0 ? (
        <div className="tv-center grow"><div className="tv-msg">No doctors set up yet.</div></div>
      ) : (
        <main className="tv-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {data.doctors.map((d) => {
            const flashing = flash[d.doctorId] && Date.now() - flash[d.doctorId] < 12000;
            return (
              <section key={d.doctorId} className={`tv-card${flashing ? ' tv-flash' : ''}`}>
                <div className="tv-doctor">{d.doctorName}</div>
                <div className="tv-now-label">अभी / Now</div>
                {d.current ? (
                  <div className="tv-now">
                    <span className="tv-token">{d.current.token}</span>
                    {d.current.name && <span className="tv-name">{d.current.name}</span>}
                    {d.current.emergency && <span className="tv-emg">Emergency</span>}
                  </div>
                ) : (
                  <div className="tv-now tv-idle">—</div>
                )}
                <div className="tv-next-label">अगला / Next</div>
                {d.next.length === 0 ? (
                  <div className="tv-next-empty">No one waiting</div>
                ) : (
                  <ul className="tv-next">
                    {d.next.map((p, i) => (
                      <li key={`${p.token}-${i}`}>
                        <span className="tv-next-token">{p.token}</span>
                        {p.name && <span className="tv-next-name">{p.name}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {d.waitingCount > d.next.length && <div className="tv-more">+{d.waitingCount - d.next.length} more waiting</div>}
              </section>
            );
          })}
        </main>
      )}

      <footer className="tv-foot">Powered by Siletry</footer>

      {!soundOn && (
        <button className="tv-start" onClick={start}>
          <span className="tv-start-big">Tap to start</span>
          <span>Turns on sound and full screen</span>
        </button>
      )}
    </div>
  );
}

/** Two-note "ding-dong" so people look up before the announcement. */
function chime(ctx: AudioContext | null) {
  if (!ctx) return;
  const t = ctx.currentTime;
  [
    [880, 0],
    [660, 0.35],
  ].forEach(([freq, at]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.4, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start(t + at);
    o.stop(t + at + 0.65);
  });
}
