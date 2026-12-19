import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, SkipBack, Upload } from 'lucide-react';
import { useAudio } from '@/components/audio/AudioPlayer';
import { BAND, DEFAULT_EQ, EQ_RANGE, FADER_SCALE, HPF_FREQ, UNITY, clamp, faderDb, fmtDb, fmtHz } from '@/components/audio/eq';
import { GOSPEL } from '@/data/playlist';

// An analog-style mixing desk: one input channel (trim, high-pass, 3-band EQ with a sweepable
// mid, pan, mute, fader) and a master section, with an LCD showing the EQ curve over the live
// spectrum. It's a front panel for the site's shared player and EQ (components/audio): whatever
// the music panel is playing comes through here, and the panel's EQ sliders move these knobs.
// Meters and the display are drawn every frame straight to the DOM/canvas, not through React.

const SERMON = GOSPEL.find((t) => t.n === 2);

const fmtTime = (s) => {
  if (!Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

function peakDb(analyser, buf) {
  analyser.getFloatTimeDomainData(buf);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

// ---------------------------------------------------------------------------------------------
// Hardware controls
// ---------------------------------------------------------------------------------------------

const silk = 'text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-300/90 select-none';

// Rotary pot: drag up/down (shift for fine), scroll, arrow keys; double-click resets.
// Linear pots with a centre value have a detent there.
function Knob({ label, value, onChange, min, max, def, log = false, color, light, size = 44, format, ends }) {
  const el = useRef(null);
  const drag = useRef(null);
  const [active, setActive] = useState(false);

  const toT = (v) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const fromT = (t) => {
    const c = clamp(t, 0, 1);
    const v = log ? min * Math.pow(max / min, c) : min + c * (max - min);
    if (!log && def > min && def < max && Math.abs(v - def) < (max - min) * 0.02) return def;
    return v;
  };
  const t = toT(value);
  const latest = useRef(null);
  latest.current = { t, onChange, fromT };

  useEffect(() => {
    const node = el.current;
    const onWheel = (e) => {
      e.preventDefault();
      const { t: now, onChange: set, fromT: from } = latest.current;
      set(from(now - Math.sign(e.deltaY) * 0.025));
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  const onKeyDown = (e) => {
    const step = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key];
    if (step) onChange(fromT(t + step));
    else if (e.key === 'Home') onChange(min);
    else if (e.key === 'End') onChange(max);
    else return;
    e.preventDefault();
  };

  const angle = -135 + 270 * t;
  const box = size + 18;
  const r = box / 2;

  return (
    <div className="flex flex-col items-center">
      <div
        ref={el}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 10) / 10}
        aria-valuetext={format(value)}
        onPointerDown={(e) => {
          e.preventDefault();
          el.current.setPointerCapture(e.pointerId);
          el.current.focus();
          drag.current = { y: e.clientY, t };
          setActive(true);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          onChange(fromT(drag.current.t + (drag.current.y - e.clientY) / (e.shiftKey ? 700 : 170)));
        }}
        onPointerUp={() => {
          drag.current = null;
          setActive(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setActive(false);
        }}
        onDoubleClick={() => onChange(def)}
        onKeyDown={onKeyDown}
        className="group relative touch-none cursor-ns-resize rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
        style={{ width: box, height: box }}
      >
        {/* printed scale */}
        <svg className="absolute inset-0" viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
          {Array.from({ length: 11 }, (_, i) => {
            const a = ((-135 + 27 * i - 90) * Math.PI) / 180;
            const inner = r - (i === 5 ? 7 : 5);
            return (
              <line
                key={i}
                x1={r + Math.cos(a) * inner}
                y1={r + Math.sin(a) * inner}
                x2={r + Math.cos(a) * (r - 1.5)}
                y2={r + Math.sin(a) * (r - 1.5)}
                stroke={i === 5 && def !== min ? '#f4f4f5' : '#a1a1aa'}
                strokeWidth={i === 0 || i === 5 || i === 10 ? 1.4 : 0.9}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        {/* the pot */}
        <div
          className="absolute rounded-full"
          style={{ inset: 9, boxShadow: '0 4px 6px rgba(0,0,0,.7), 0 1px 0 rgba(255,255,255,.06)' }}
        >
          <div className="absolute inset-0 rounded-full" style={{ transform: `rotate(${angle}deg)` }}>
            {/* ridged skirt */}
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: 'repeating-conic-gradient(#33363c 0deg 5deg, #1c1e22 5deg 10deg)' }}
            />
            <div className="absolute inset-[2px] rounded-full ring-1 ring-black/60" />
            {/* coloured cap */}
            <div
              className="absolute rounded-full"
              style={{
                inset: '20%',
                background: `radial-gradient(circle at 50% 30%, ${light}, ${color} 60%, ${color})`,
                boxShadow: 'inset 0 -2px 3px rgba(0,0,0,.45), inset 0 1px 1px rgba(255,255,255,.4)',
              }}
            />
            {/* pointer line */}
            <div className="absolute left-1/2 top-[3px] h-[42%] w-[2.5px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_2px_rgba(0,0,0,.6)]" />
          </div>
          {/* fixed overhead light */}
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{ background: 'radial-gradient(circle at 35% 22%, rgba(255,255,255,.28), rgba(255,255,255,0) 45%)' }}
          />
        </div>
        {ends && (
          <>
            <span className="absolute -bottom-0.5 left-0 text-[7.5px] font-medium text-zinc-400 select-none">{ends[0]}</span>
            <span className="absolute -bottom-0.5 right-0 text-[7.5px] font-medium text-zinc-400 select-none">{ends[1]}</span>
          </>
        )}
        {active && (
          <span className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-black/90 px-1.5 py-0.5 font-mono text-[10px] text-amber-300 shadow">
            {format(value)}
          </span>
        )}
      </div>
      <span className={`${silk} mt-0.5`}>{label}</span>
    </div>
  );
}

// Backlit square switch.
function PushButton({ label, on, onClick, color = '#f59e0b', wide = false }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex flex-col items-center gap-1 outline-none group">
      <span
        className={`block h-[22px] rounded-[3px] border border-black/80 transition-[background,box-shadow] duration-75 group-active:translate-y-px group-focus-visible:ring-2 group-focus-visible:ring-sky-400/70 ${wide ? 'w-14' : 'w-11'}`}
        style={
          on
            ? {
                background: `linear-gradient(${color}, ${color}cc)`,
                boxShadow: `0 0 12px ${color}aa, inset 0 1px 1px rgba(255,255,255,.55), inset 0 -2px 2px rgba(0,0,0,.25)`,
              }
            : {
                background: 'linear-gradient(#3a3d43, #26282d)',
                boxShadow: '0 2px 2px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.12), inset 0 -2px 0 rgba(0,0,0,.35)',
              }
        }
      />
      <span className={silk}>{label}</span>
    </button>
  );
}

// LED ladder; the lit layer is clipped every frame by the parent's animation loop.
const LADDER =
  'repeating-linear-gradient(to top, transparent 0 3px, #0a0a0a 3px 4px), linear-gradient(to top, #22c55e 0 66%, #facc15 66% 84%, #ef4444 84% 100%)';
function Meter({ litRef, holdRef, className = '' }) {
  return (
    <div className={`relative w-2 rounded-[2px] bg-black p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,.9)] ${className}`}>
      <div className="absolute inset-[2px] opacity-[0.14]" style={{ background: LADDER }} />
      <div
        ref={litRef}
        className="absolute inset-[2px]"
        style={{ background: LADDER, clipPath: 'inset(100% 0 0 0)', filter: 'drop-shadow(0 0 2px rgba(74,222,128,.6))' }}
      />
      <div ref={holdRef} className="absolute left-[2px] right-[2px] h-[3px] bg-zinc-100 opacity-0" style={{ bottom: 2 }} />
    </div>
  );
}

// Long-throw fader: drag the cap, click the slot to jump, arrows to nudge, double-click for 0 dB.
function Fader({ label, value, onChange, height = 230, children }) {
  const track = useRef(null);
  const drag = useRef(null);
  const CAP = 40;
  const travel = height - CAP;

  const fromPointer = (y) => {
    const rect = track.current.getBoundingClientRect();
    return clamp(1 - (y - rect.top - CAP / 2) / travel, 0, 1);
  };
  const snap = (p) => (Math.abs(p - UNITY) < 0.012 ? UNITY : p);
  const db = faderDb(value);

  return (
    <div className="flex items-stretch gap-1.5">
      {/* printed scale */}
      <div className="relative w-6" style={{ height }} aria-hidden="true">
        {FADER_SCALE.concat([[0, -Infinity]]).map(([p, d]) => (
          <span
            key={p}
            className={`absolute right-0 flex items-center gap-0.5 text-[8px] leading-none ${d === 0 ? 'font-bold text-zinc-100' : 'text-zinc-400'} select-none`}
            style={{ top: CAP / 2 + (1 - p) * travel, transform: 'translateY(-50%)' }}
          >
            {d === -Infinity ? '∞' : d > 0 ? `+${d}` : d === 0 ? 'U' : -d}
            <span className={`inline-block h-px ${d === 0 ? 'w-2 bg-zinc-100' : 'w-1.5 bg-zinc-500'}`} />
          </span>
        ))}
      </div>
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={Math.round(value * 100) / 100}
        aria-valuetext={`${fmtDb(db)} dB`}
        className="relative w-10 touch-none cursor-ns-resize outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 rounded"
        style={{ height }}
        onPointerDown={(e) => {
          e.preventDefault();
          track.current.setPointerCapture(e.pointerId);
          track.current.focus();
          const rect = track.current.getBoundingClientRect();
          const capTop = rect.top + (1 - value) * travel;
          const onCap = e.clientY >= capTop && e.clientY <= capTop + CAP;
          if (!onCap) onChange(snap(fromPointer(e.clientY)));
          drag.current = { y: e.clientY, p: onCap ? value : fromPointer(e.clientY) };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const scale = e.shiftKey ? 4 : 1;
          onChange(snap(clamp(drag.current.p - (e.clientY - drag.current.y) / travel / scale, 0, 1)));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => onChange(UNITY)}
        onKeyDown={(e) => {
          const step = { ArrowUp: 0.01, ArrowDown: -0.01, PageUp: 0.08, PageDown: -0.08 }[e.key];
          if (step) onChange(clamp(value + step, 0, 1));
          else if (e.key === 'Home') onChange(0);
          else if (e.key === 'End') onChange(1);
          else return;
          e.preventDefault();
        }}
      >
        {/* slot */}
        <div
          className="absolute left-1/2 w-[7px] -translate-x-1/2 rounded-full bg-black shadow-[inset_0_1px_3px_rgba(0,0,0,1),0_1px_0_rgba(255,255,255,.08)]"
          style={{ top: CAP / 2 - 6, bottom: CAP / 2 - 6 }}
        />
        {/* cap */}
        <div
          className="absolute left-0 right-0 rounded-[4px]"
          style={{
            top: (1 - value) * travel,
            height: CAP,
            background:
              'linear-gradient(to bottom, rgba(255,255,255,.18), rgba(255,255,255,0) 35%, rgba(0,0,0,0) 65%, rgba(0,0,0,.35)), repeating-linear-gradient(to bottom, #4a4d54 0 3px, #2f3237 3px 5px)',
            boxShadow: '0 6px 8px rgba(0,0,0,.75), 0 2px 2px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.25)',
          }}
        >
          <div className="absolute left-1 right-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-zinc-100 shadow-[0_0_3px_rgba(255,255,255,.5)]" />
        </div>
      </div>
      {children}
    </div>
  );
}

function Screw({ className }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute h-2.5 w-2.5 rounded-full ${className}`}
      style={{
        background: 'radial-gradient(circle at 35% 30%, #a1a1aa, #52525b 60%, #27272a)',
        boxShadow: '0 1px 1px rgba(0,0,0,.8), inset 0 0 1px rgba(0,0,0,.6)',
      }}
    >
      <span className="absolute left-1/2 top-1/2 h-[1.5px] w-2 -translate-x-1/2 -translate-y-1/2 rotate-[30deg] bg-zinc-800" />
    </span>
  );
}

// Brushed-metal module with screws in the corners.
function Panel({ children, className = '' }) {
  return (
    <div
      className={`relative rounded-md border border-black/70 px-3 pb-3 pt-5 ${className}`}
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(255,255,255,.018) 0 1px, rgba(0,0,0,.02) 1px 3px), linear-gradient(to bottom, #34373d, #24262b 30%, #1d1f23)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,.1), inset 0 -1px 0 rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.6)',
      }}
    >
      <Screw className="left-1.5 top-1.5" />
      <Screw className="right-1.5 top-1.5" />
      <Screw className="bottom-1.5 left-1.5" />
      <Screw className="bottom-1.5 right-1.5" />
      {children}
    </div>
  );
}

const Divider = ({ label }) => (
  <div className="my-2 flex w-full items-center gap-1.5" aria-hidden="true">
    <span className="h-px flex-1 bg-zinc-500/50" />
    {label && <span className={`${silk} text-zinc-400`}>{label}</span>}
    <span className="h-px flex-1 bg-zinc-500/50" />
  </div>
);

// Small rubber transport key.
function Key({ label, onClick, children, disabled }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 w-11 items-center justify-center rounded-[5px] border border-black/80 text-zinc-200 outline-none transition active:translate-y-px focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:opacity-40"
      style={{
        background: 'linear-gradient(#45484f, #2a2c31)',
        boxShadow: '0 3px 3px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.15), inset 0 -2px 0 rgba(0,0,0,.35)',
      }}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------
// The desk
// ---------------------------------------------------------------------------------------------

export default function MixerEq() {
  const audio = useAudio();
  const { eq, setEq, track, playing, time, duration, error } = audio;
  const engine = useRef(null);
  const fileInput = useRef(null);
  const canvas = useRef(null);
  const meters = {
    ch: [useRef(null), useRef(null)],
    l: [useRef(null), useRef(null)],
    r: [useRef(null), useRef(null)],
  };

  // Each control reads and writes the shared EQ.
  const bind = (key) => (v) => setEq((s) => ({ [key]: typeof v === 'function' ? v(s[key]) : v }));
  const { trim, hpf, hf: hfGain, mf: mfGain, mfFreq, lf: lfGain, eqIn, pan, mute, fader, master: masterFader } = eq;
  const [setTrim, setHpf, setHf, setMf, setMfFreq, setLf, setEqIn, setPan, setMute, setFader, setMasterFader] = [
    'trim', 'hpf', 'hf', 'mf', 'mfFreq', 'lf', 'eqIn', 'pan', 'mute', 'fader', 'master',
  ].map(bind);

  // YouTube songs play inside YouTube's iframe, out of the EQ's reach.
  const streamed = track?.kind === 'youtube';
  const streamedRef = useRef(streamed);
  streamedRef.current = streamed;
  const file = track
    ? { name: track.title, label: track.title.slice(0, 16).toUpperCase() }
    : { name: 'Nothing loaded', label: '—' };
  const [dropping, setDropping] = useState(false);

  // Hook into the shared EQ graph, and cue the sermon sample if nothing is loaded yet.
  useEffect(() => {
    engine.current = audio.getEngine();
    if (!audio.track) audio.cue(SERMON);
    // once, on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Meters and the LCD, every frame.
  useEffect(() => {
    const N = 220;
    const freqs = new Float32Array(N);
    for (let i = 0; i < N; i++) freqs[i] = 20 * Math.pow(1000, i / (N - 1));
    const mag = new Float32Array(N);
    const total = new Float32Array(N);
    const phase = new Float32Array(N);
    const timeBuf = new Float32Array(4096);
    const state = { ch: { db: -Infinity, hold: -Infinity, holdT: 0 }, l: { db: -Infinity, hold: -Infinity, holdT: 0 }, r: { db: -Infinity, hold: -Infinity, holdT: 0 } };
    let spec = null;
    let raf;
    let last = performance.now();

    const toLevel = (db) => clamp((db + 54) / 60, 0, 1); // -54 dBFS → bottom, +6 → top

    const drawMeter = (key, db, now, dt) => {
      const s = state[key];
      s.db = Math.max(db, s.db - 30 * dt); // falls at 30 dB/s
      if (db >= s.hold || now - s.holdT > 1200) {
        s.hold = db;
        s.holdT = now;
      }
      const [lit, hold] = meters[key];
      if (lit.current) lit.current.style.clipPath = `inset(${(1 - toLevel(s.db)) * 100}% 0 0 0)`;
      if (hold.current) {
        const lv = toLevel(s.hold);
        hold.current.style.opacity = lv > 0.02 ? '0.9' : '0';
        hold.current.style.bottom = `calc(${lv * 100}% - 3px)`;
        hold.current.style.background = lv > 0.84 ? '#f87171' : '#f4f4f5';
      }
    };

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const e = engine.current;
      const cv = canvas.current;
      if (e && cv) {
        const live = !e.audio.paused && !streamedRef.current;
        drawMeter('ch', live ? peakDb(e.chAnalyser, timeBuf) : -Infinity, now, dt);
        drawMeter('l', live ? peakDb(e.left, timeBuf.subarray(0, 1024)) : -Infinity, now, dt);
        drawMeter('r', live ? peakDb(e.right, timeBuf.subarray(0, 1024)) : -Infinity, now, dt);

        const g = cv.getContext('2d');
        const W = cv.width;
        const H = cv.height;
        const dpr = window.devicePixelRatio || 1;
        const x = (f) => (Math.log(f / 20) / Math.log(1000)) * W;
        const RANGE = 18;
        const y = (db) => H / 2 - (db / RANGE) * (H / 2 - 14 * dpr);
        g.clearRect(0, 0, W, H);

        // grid
        g.lineWidth = 1;
        g.font = `${9 * dpr}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        g.fillStyle = 'rgba(125,211,252,.45)';
        [50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach((f) => {
          g.strokeStyle = 'rgba(56,189,248,.12)';
          g.beginPath();
          g.moveTo(x(f), 0);
          g.lineTo(x(f), H);
          g.stroke();
          g.fillText(fmtHz(f), x(f) + 3 * dpr, H - 5 * dpr);
        });
        [-12, -6, 0, 6, 12].forEach((d) => {
          g.strokeStyle = d === 0 ? 'rgba(56,189,248,.3)' : 'rgba(56,189,248,.12)';
          g.beginPath();
          g.moveTo(0, y(d));
          g.lineTo(W, y(d));
          g.stroke();
          if (d !== 0) g.fillText(`${d > 0 ? '+' : ''}${d}`, 4 * dpr, y(d) - 3 * dpr);
        });

        // live spectrum (post-EQ)
        const an = e.chAnalyser;
        if (!spec) spec = new Float32Array(an.frequencyBinCount);
        if (live) {
          an.getFloatFrequencyData(spec);
          const nyq = e.ctx.sampleRate / 2;
          g.beginPath();
          g.moveTo(0, H);
          for (let px = 0; px <= W; px += 2 * dpr) {
            const f = 20 * Math.pow(1000, px / W);
            const bin = Math.min(spec.length - 1, Math.round((f / nyq) * spec.length));
            const lv = clamp((spec[bin] + 100) / 75, 0, 1);
            g.lineTo(px, H - lv * H * 0.9);
          }
          g.lineTo(W, H);
          g.closePath();
          const grad = g.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, 'rgba(56,189,248,.45)');
          grad.addColorStop(1, 'rgba(56,189,248,.05)');
          g.fillStyle = grad;
          g.fill();
        }

        // EQ curve: the product of every filter's response
        total.fill(1);
        [e.hpf, e.lf, e.mf, e.hf].forEach((node) => {
          node.getFrequencyResponse(freqs, mag, phase);
          for (let i = 0; i < N; i++) total[i] *= mag[i];
        });
        g.beginPath();
        for (let i = 0; i < N; i++) {
          const d = clamp(20 * Math.log10(total[i] || 1e-6), -RANGE - 4, RANGE + 4);
          const px = (i / (N - 1)) * W;
          if (i === 0) g.moveTo(px, y(d));
          else g.lineTo(px, y(d));
        }
        g.strokeStyle = '#fbbf24';
        g.lineWidth = 2 * dpr;
        g.shadowColor = 'rgba(251,191,36,.7)';
        g.shadowBlur = 8 * dpr;
        g.stroke();
        g.shadowBlur = 0;
        g.lineTo(W, y(0));
        g.lineTo(0, y(0));
        g.closePath();
        g.fillStyle = 'rgba(251,191,36,.08)';
        g.fill();

        // band handles, sitting on the curve at each band's frequency
        [
          [e.lf.frequency.value, BAND.lf.light],
          [e.mf.frequency.value, BAND.mf.light],
          [e.hf.frequency.value, BAND.hf.light],
        ].forEach(([f, c]) => {
          const i = Math.round((Math.log(f / 20) / Math.log(1000)) * (N - 1));
          const d = clamp(20 * Math.log10(total[clamp(i, 0, N - 1)] || 1e-6), -RANGE - 4, RANGE + 4);
          g.beginPath();
          g.arc(x(f), y(d), 4.5 * dpr, 0, Math.PI * 2);
          g.fillStyle = c;
          g.fill();
          g.strokeStyle = 'rgba(0,0,0,.6)';
          g.lineWidth = 1.5 * dpr;
          g.stroke();
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // meters holds refs, which are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the canvas sharp at its laid-out size.
  useEffect(() => {
    const cv = canvas.current;
    const ro = new ResizeObserver(([entry]) => {
      const dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(entry.contentRect.width * dpr);
      cv.height = Math.round(entry.contentRect.height * dpr);
    });
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);

  // The desk sits in a card or overlay, so it plays without popping the music panel open.
  const quiet = { reveal: false };
  const togglePlay = () => (track ? audio.toggle() : audio.play(SERMON, quiet));
  const loadFile = (f) => audio.playFile(f, quiet);
  const flat = () => setEq(DEFAULT_EQ);

  const fmtGain = (v) => `${fmtDb(v)} dB`;
  const eqKnob = { min: -EQ_RANGE, max: EQ_RANGE, def: 0, format: fmtGain, ends: ['-15', '+15'] };

  return (
    <div
      className="relative min-h-full bg-[radial-gradient(ellipse_at_top,#2a2c31,#0d0e10_70%)] px-2 py-4 sm:px-5 sm:py-6"
      onDragOver={(ev) => {
        ev.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget)) setDropping(false);
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        setDropping(false);
        loadFile(ev.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="audio/*,video/*"
        className="hidden"
        onChange={(ev) => {
          loadFile(ev.target.files?.[0]);
          ev.target.value = '';
        }}
      />

      {/* desk chassis: wooden cheeks either side, like a classic analog console */}
      <div
        className="mx-auto flex max-w-5xl rounded-xl p-0 shadow-[0_20px_40px_rgba(0,0,0,.6)]"
        style={{ background: 'linear-gradient(90deg, #5b3a22, #7a4f2e 40%, #5b3a22)' }}
      >
        <div className="w-2.5 sm:w-4 flex-shrink-0 rounded-l-xl" style={{ background: 'repeating-linear-gradient(180deg, #6b4428 0 7px, #5a3820 7px 11px, #74492a 11px 17px)' }} aria-hidden="true" />
        <div className="grid flex-1 grid-cols-[auto_auto] justify-center gap-2 bg-[#141517] p-2 sm:gap-3 sm:p-3 md:grid-cols-[auto_minmax(0,1fr)_auto]">
          {/* ---------------- input channel ---------------- */}
          <Panel className="flex w-[148px] flex-col items-center">
            <div className="mb-1 flex w-full items-center justify-between">
              <span className={silk}>Input</span>
              <span className="rounded-sm bg-black/60 px-1.5 py-px font-mono text-[10px] font-bold text-zinc-100">1</span>
            </div>
            <Knob label="Trim" value={trim} onChange={setTrim} min={-12} max={12} def={0} color="#d4d4d8" light="#fafafa" size={38} format={fmtGain} ends={['-12', '+12']} />
            <div className="mt-1.5">
              <PushButton label={`${HPF_FREQ} Hz HPF`} on={hpf} onClick={() => setHpf((v) => !v)} color="#f59e0b" wide />
            </div>
            <Divider label="EQ" />
            <Knob label={`HF · ${fmtHz(BAND.hf.freq)}`} value={hfGain} onChange={setHf} {...eqKnob} color={BAND.hf.color} light={BAND.hf.light} />
            <div className="mt-1 flex items-start gap-1">
              <Knob label="Mid" value={mfGain} onChange={setMf} {...eqKnob} color={BAND.mf.color} light={BAND.mf.light} size={38} />
              <Knob
                label="Freq"
                value={mfFreq}
                onChange={setMfFreq}
                min={100}
                max={8000}
                def={1000}
                log
                color="#15803d"
                light="#4ade80"
                size={30}
                format={(f) => `${fmtHz(f)}Hz`}
                ends={['100', '8k']}
              />
            </div>
            <div className="mt-1">
              <Knob label={`LF · ${fmtHz(BAND.lf.freq)}`} value={lfGain} onChange={setLf} {...eqKnob} color={BAND.lf.color} light={BAND.lf.light} />
            </div>
            <div className="mt-1.5">
              <PushButton label="EQ In" on={eqIn} onClick={() => setEqIn((v) => !v)} color="#22c55e" />
            </div>
            <Divider />
            <Knob
              label="Pan"
              value={pan}
              onChange={setPan}
              min={-1}
              max={1}
              def={0}
              color="#52525b"
              light="#a1a1aa"
              size={32}
              format={(v) => (Math.abs(v) < 0.01 ? 'C' : `${v < 0 ? 'L' : 'R'}${Math.round(Math.abs(v) * 100)}`)}
              ends={['L', 'R']}
            />
            <div className="mt-1.5">
              <PushButton label="Mute" on={mute} onClick={() => setMute((v) => !v)} color="#ef4444" />
            </div>
            <Divider />
            <Fader label="Channel 1 fader" value={fader} onChange={setFader} height={210}>
              <Meter litRef={meters.ch[0]} holdRef={meters.ch[1]} />
            </Fader>
            {/* masking-tape scribble strip */}
            <div
              className="mt-3 w-full -rotate-1 truncate rounded-[1px] px-1.5 py-1 text-center text-[13px] leading-none text-zinc-800"
              style={{
                background: 'linear-gradient(#efe6cf, #e2d6b8)',
                boxShadow: '0 1px 2px rgba(0,0,0,.5)',
                fontFamily: '"Marker Felt", "Comic Sans MS", "Segoe Print", cursive',
              }}
              title={file.name}
            >
              {file.label}
            </div>
          </Panel>

          {/* ---------------- display + transport ---------------- */}
          <Panel className="order-first col-span-2 flex min-w-0 flex-col md:order-none md:col-span-1">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className={silk}>EQ / Spectrum</span>
              <span className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${playing ? 'bg-green-400 shadow-[0_0_6px_#4ade80]' : 'bg-zinc-600'}`} />
                <span className={silk}>{playing ? 'Signal' : 'Standby'}</span>
              </span>
            </div>
            {/* recessed LCD */}
            <div className="relative flex-1 min-h-[220px] overflow-hidden rounded border-2 border-black bg-[#04080b] shadow-[inset_0_0_20px_rgba(0,0,0,.9),0_1px_0_rgba(255,255,255,.08)]">
              <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label="EQ curve over the live spectrum" role="img" />
              <div className="pointer-events-none absolute left-0 right-0 top-0 flex items-start justify-between gap-3 px-3 pt-2 font-mono text-[11px] text-sky-300/90">
                <span className="truncate">{file.name}</span>
                <span className="flex-shrink-0 tabular-nums">
                  {fmtTime(time)} / {fmtTime(duration)}
                </span>
              </div>
              {streamed && (
                <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 rounded border border-amber-400/50 bg-black/70 px-3 py-2 text-center font-mono text-[11px] leading-relaxed text-amber-200">
                  STREAMED FROM YOUTUBE · THE EQ CAN'T REACH THIS AUDIO
                  <span className="block text-amber-200/70">Pick a song from the playlist or load your own file to hear it.</span>
                </div>
              )}
              {!eqIn && !streamed && (
                <span className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2 animate-pulse rounded border border-amber-400/60 px-2 py-0.5 font-mono text-[10px] tracking-widest text-amber-300">
                  EQ BYPASSED
                </span>
              )}
              {/* scan lines */}
              <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: 'repeating-linear-gradient(transparent 0 2px, rgba(0,0,0,.35) 2px 3px)' }} />
              <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,.06), transparent 40%)' }} />
              {dropping && (
                <div className="absolute inset-0 flex items-center justify-center bg-sky-500/15 font-mono text-sm tracking-widest text-sky-200 ring-2 ring-inset ring-sky-400/70">
                  DROP TO LOAD
                </div>
              )}
            </div>
            {/* band readout */}
            <div className="mt-2 grid grid-cols-4 gap-px overflow-hidden rounded border border-black bg-black font-mono text-[10px] sm:text-[11px]">
              {[
                ['HF', fmtDb(hfGain), BAND.hf.light],
                ['MID', fmtDb(mfGain), BAND.mf.light],
                ['FREQ', `${fmtHz(mfFreq)}Hz`, BAND.mf.light],
                ['LF', fmtDb(lfGain), BAND.lf.light],
              ].map(([k, v, c]) => (
                <div key={k} className="bg-[#070b0e] px-2 py-1.5 text-center">
                  <span className="block text-[8px] tracking-widest text-zinc-500">{k}</span>
                  <span className="tabular-nums" style={{ color: eqIn ? c : '#52525b' }}>
                    {v}
                  </span>
                </div>
              ))}
            </div>
            {/* transport */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Key label="Back to start" onClick={() => audio.seekTo(0)}>
                <SkipBack className="h-4 w-4" />
              </Key>
              <Key label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
                {playing ? <Pause className="h-4 w-4 text-green-400" /> : <Play className="h-4 w-4" />}
              </Key>
              <input
                type="range"
                aria-label="Playback position"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                onChange={(ev) => audio.seekTo(Number(ev.target.value))}
                className="mixer-scrub h-9 min-w-[8rem] flex-1"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-black/80 bg-gradient-to-b from-[#45484f] to-[#2a2c31] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-100 shadow-[0_3px_3px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.15)] outline-none active:translate-y-px focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                <Upload className="h-3.5 w-3.5" /> Load file
              </button>
              <button
                type="button"
                onClick={flat}
                className="ml-auto rounded-[5px] border border-black/80 bg-gradient-to-b from-[#45484f] to-[#2a2c31] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-100 shadow-[0_3px_3px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.15)] outline-none active:translate-y-px focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                Zero the desk
              </button>
            </div>
            {error && <p className="mt-2 font-mono text-[11px] text-red-400">{error}</p>}
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-400">
              Drag a knob up or down to turn it (hold Shift for fine moves), scroll over it, or double-click to reset. Drop any audio file on the desk to EQ it. Nothing is uploaded; it plays in your browser.
            </p>
          </Panel>

          {/* ---------------- master ---------------- */}
          <Panel className="flex w-[118px] flex-col items-center">
            <span className={`${silk} mb-2`}>Main Mix</span>
            <div className="flex items-end gap-3">
              {['l', 'r'].map((side) => (
                <div key={side} className="flex flex-col items-center gap-1">
                  <Meter litRef={meters[side][0]} holdRef={meters[side][1]} className="h-[300px] w-2.5" />
                  <span className={silk}>{side}</span>
                </div>
              ))}
              <div className="relative h-[300px] text-[7.5px] leading-none text-zinc-400 select-none" aria-hidden="true">
                {[6, 0, -6, -12, -24, -36, -54].map((d) => (
                  <span key={d} className="absolute left-0" style={{ bottom: `calc(${((d + 54) / 60) * 100}% - 3px)` }}>
                    {d > 0 ? `+${d}` : d}
                  </span>
                ))}
              </div>
            </div>
            <Divider />
            <div className="flex flex-1 flex-col justify-end">
              <Fader label="Main mix fader" value={masterFader} onChange={setMasterFader} height={240} />
            </div>
            <div className="mt-3 w-full rounded-sm bg-black/70 py-1 text-center font-mono text-[10px] tabular-nums text-amber-300">
              {fmtDb(faderDb(masterFader))} dB
            </div>
            <span className={`${silk} mt-2 text-red-400/90`}>Main</span>
          </Panel>
        </div>
        <div className="w-2.5 sm:w-4 flex-shrink-0 rounded-r-xl" style={{ background: 'repeating-linear-gradient(180deg, #6b4428 0 7px, #5a3820 7px 11px, #74492a 11px 17px)' }} aria-hidden="true" />
      </div>
    </div>
  );
}
