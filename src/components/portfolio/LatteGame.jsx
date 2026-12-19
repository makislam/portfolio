import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { clamp01, createPourEngine } from './latte/sim';
import { saveLatte, shareCard, lastName } from './latte/wall';
import LatteWall from './latte/LatteWall';
import { Volume2, VolumeX } from 'lucide-react';
import { createCoffeeAudio } from './latte/sound';

// A home-barista game: grind, tamp, pull a shot, steam milk, then pour latte art.
// A large 3D scene (latte/CoffeeScene) that the camera flies around, with the steps and
// controls in a sidebar beside it (below it on phones). It fills whatever box it's put in.
// Stages share live state with the scene through the mutable `world` ref.

const CoffeeScene = lazy(() => import('./latte/CoffeeScene'));

const btn =
  'rounded-full bg-accent text-ivory-light px-5 py-2.5 text-sm font-medium select-none shadow-sm shadow-accent/30 transition hover:brightness-105 disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed';
const btnGhost =
  'rounded-full border border-ivory-dark dark:border-slate-600 text-slate-800 dark:text-ivory-light px-5 py-2.5 text-sm select-none transition-colors hover:bg-ivory dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed';

// Calls fn(dtSeconds) every animation frame while `active`.
function useTicker(active, fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return undefined;
    let raf;
    let last = performance.now();
    const loop = (t) => {
      ref.current(Math.min((t - last) / 1000, 0.25));
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}

// A value that rises at `rate` per second while held. Timed from timestamps, so it stays
// accurate even when frames are slow.
function useHeld(rate, max, initial) {
  const [value, setValue] = useState(initial);
  const [hold, setHoldState] = useState(false);
  const start = useRef(null);
  const base = useRef(initial);
  const current = () =>
    Math.min(max, base.current + (start.current == null ? 0 : (rate * (performance.now() - start.current)) / 1000));
  useTicker(hold, () => setValue(current()));
  const setHold = (on) => {
    if (on && start.current == null) start.current = performance.now();
    if (!on && start.current != null) {
      base.current = current();
      start.current = null;
      setValue(base.current);
    }
    setHoldState(on);
  };
  const reset = () => {
    base.current = initial;
    setValue(initial);
  };
  return [value, hold, setHold, reset];
}

// Drives the synthesised bar sounds (latte/sound.js) from the shared world each frame.
// Browsers only let audio start from a user gesture, so the context is created on the first
// press inside the game. Returns the unlock handler for the game's root, and the mute toggle.
const MUTE_KEY = 'latte-muted';
function useCoffeeSound(world) {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const audio = useRef(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  useEffect(() => {
    let raf;
    let last = performance.now();
    const loop = (t) => {
      audio.current?.update(world.current, Math.min((t - last) / 1000, 0.1));
      last = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const visibility = () => {
      const a = audio.current;
      if (!a) return;
      if (document.hidden) a.ctx.suspend();
      else if (!mutedRef.current) a.ctx.resume();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', visibility);
      audio.current?.close();
      audio.current = null;
    };
  }, [world]);
  const unlock = () => {
    if (mutedRef.current) return;
    if (!audio.current) audio.current = createCoffeeAudio();
    if (audio.current?.ctx.state === 'suspended') audio.current.ctx.resume();
  };
  const toggle = () => {
    const m = !muted;
    setMuted(m);
    mutedRef.current = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* private mode */
    }
    if (!m && !audio.current) audio.current = createCoffeeAudio();
    audio.current?.setMuted(m);
  };
  return { muted, toggle, unlock };
}

// Mirrors values into the shared world object for the 3D scene.
function useWorld(world, values) {
  useEffect(() => {
    Object.assign(world.current, values);
  });
}

// Press-and-hold button that works with mouse, touch and keyboard.
function HoldButton({ onChange, disabled, children }) {
  const up = () => onChange(false);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${btn} touch-none`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onChange(true);
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          onChange(true);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') onChange(false);
      }}
    >
      {children}
    </button>
  );
}

function Meter({ value, max, lo, hi, unit, digits = 1 }) {
  return (
    <div>
      <div className="relative h-3 rounded-full bg-ivory-dark dark:bg-slate-700 overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${clamp01(value / max) * 100}%` }} />
        {lo != null && (
          <div
            className="absolute inset-y-0 border-x-2 border-emerald-600 bg-emerald-500/25"
            style={{ left: `${(lo / max) * 100}%`, width: `${((hi - lo) / max) * 100}%` }}
          />
        )}
      </div>
      <div className="mt-1 flex justify-between text-xs text-cloud-dark dark:text-cloud-light">
        <span className="font-medium text-slate-900 dark:text-ivory-light">
          {value.toFixed(digits)}
          {unit}
        </span>
        {lo != null && (
          <span>
            target {lo}–{hi}
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

function Stage({ title, hint, children }) {
  return (
    <div>
      <h4 className="text-2xl font-light tracking-tight text-slate-900 dark:text-ivory-light">{title}</h4>
      <p className="mt-2 mb-6 text-sm leading-relaxed text-cloud-dark dark:text-cloud-light">{hint}</p>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

// ---------- 1. Grind ----------
// The Opus 2's dial sets grind size. Each bag of beans wants a different setting, so the
// first shot tells you which way to go, just like dialling in at home.
function Grind({ world, setup, onSetup, onNext }) {
  const [dose, hold, setHold, dump] = useHeld(3.2, 24, 0);
  useWorld(world, { dose, grinding: hold, tamped: false, grindSize: setup.grind, engine: null });
  const change = (d) => onSetup({ grind: Math.max(1, Math.min(10, setup.grind + d)) });
  return (
    <Stage
      title="Grind"
      hint={
        setup.shots
          ? 'Adjust the grind from what your last shot told you, then grind 18 g.'
          : 'Set the Opus 2 dial, then hold to grind 18 g into the portafilter. New beans: start around 5 and adjust after your first shot.'
      }
    >
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">Grind size</p>
        <div className="mt-2 flex items-center gap-3">
          <button type="button" className={btnGhost} disabled={hold || setup.grind <= 1} onClick={() => change(-0.5)} aria-label="Finer">
            Finer
          </button>
          <span className="w-14 text-center text-2xl font-light tabular-nums text-slate-900 dark:text-ivory-light">{setup.grind.toFixed(1)}</span>
          <button type="button" className={btnGhost} disabled={hold || setup.grind >= 10} onClick={() => change(0.5)} aria-label="Coarser">
            Coarser
          </button>
        </div>
      </div>
      <Meter value={dose} max={24} lo={17.5} hi={18.5} unit=" g" />
      <div className="flex flex-wrap gap-3">
        <HoldButton onChange={setHold}>{hold ? 'Grinding…' : 'Hold to grind'}</HoldButton>
        <button type="button" className={btnGhost} disabled={hold || dose === 0} onClick={dump}>
          Dump it
        </button>
        <button
          type="button"
          className={btnGhost}
          disabled={hold || dose < 8}
          onClick={() => onNext({ dose, grind: clamp01(1 - Math.abs(dose - 18) / 3) })}
        >
          Next →
        </button>
      </div>
    </Stage>
  );
}

// ---------- 2. Distribute and tamp ----------
function Tamp({ world, onNext }) {
  const [t, setT] = useState(0);
  const [locked, setLocked] = useState(null);
  const [wdt, setWdt] = useState(false);
  useTicker(locked === null, (dt) => setT((x) => x + dt));
  // The 3D tamper shows this angle, so what you see is what gets scored.
  const angle = Math.sin(t * 2.4) * 10;
  useWorld(world, { tampLive: angle, tampLocked: locked !== null, tampAngle: locked ?? 0, tamped: locked !== null, distributed: wdt });
  const level = locked !== null && Math.abs(locked) < 2;
  // Clumps left in the bed make water find an easy path (channelling); stirring breaks them up.
  const even = clamp01(1 - Math.abs(locked ?? 0) / 10) * (wdt ? 1 : 0.8);
  return (
    <Stage title="Distribute and tamp" hint="Stir out the clumps first, then press when the tamper is level. A tilted or clumpy puck lets water channel through.">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={wdt ? btnGhost : btn} disabled={wdt || locked !== null} onClick={() => setWdt(true)}>
          {wdt ? 'Stirred' : 'Stir with a WDT tool'}
        </button>
        {!wdt && locked === null && <span className="text-xs text-cloud-dark dark:text-cloud-light">optional, but it helps</span>}
      </div>
      {locked !== null && (
        <p className="text-sm text-slate-900 dark:text-ivory-light">
          {level ? 'Level.' : `Off by ${Math.abs(locked).toFixed(1)}°.`} {wdt ? '' : 'Some clumps left in the bed.'}
          {level && wdt ? ' A good, even puck.' : ''}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {locked === null ? (
          <button type="button" className={wdt ? btn : btnGhost} onClick={() => setLocked(angle)}>
            Tamp
          </button>
        ) : (
          <>
            <button type="button" className={btnGhost} onClick={() => setLocked(null)}>
              Again
            </button>
            <button type="button" className={btn} onClick={() => onNext({ tamp: even })}>
              Lock in →
            </button>
          </>
        )}
      </div>
    </Stage>
  );
}

// ---------- 3. Pull the shot ----------
// Times are real shot times, played 3× faster. With the right grind an 18 g dose gives 36 g
// in about 28 s. Too coarse runs fast and sour, too fine chokes and runs bitter, and an uneven
// puck channels: fast, with a blonde, spurting stream.
const SPEED = 3;
function shotModel(dose, tamp, grind, ideal) {
  const g = (grind / ideal) ** 2.4;
  const channel = 1 + (1 - tamp) * 0.7;
  const rate = 1.55 * g * (18 / dose) ** 1.4 * channel;
  const firstDrip = Math.max(3, Math.min(16, 7.5 / (g * channel) ** 0.7));
  return { rate, firstDrip, channel };
}

function Pull({ world, dose, tamp, setup, onNext, onRedial }) {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(false);
  const [stopped, setStopped] = useState(false);
  const startedAt = useRef(0);
  const { rate, firstDrip, channel } = shotModel(dose, tamp, setup.grind, setup.ideal);
  // Flow eases in over a couple of seconds after the first drips.
  const flowT = Math.max(0, t - firstDrip);
  const yieldG = rate * Math.max(0, flowT - 1.2 * (1 - Math.exp(-flowT / 1.2)));
  useTicker(run, () => setT(Math.min(60, ((performance.now() - startedAt.current) / 1000) * SPEED)));
  useEffect(() => {
    if (run && t >= 60) {
      setRun(false);
      setStopped(true);
    }
  }, [run, t]);
  const ratio = yieldG / dose;
  // Fast shots give pale, thin crema; slow ones dark and heavy.
  const crema = Math.max(0.2, Math.min(0.85, 0.5 + (ratio - 2) * 0.2 + (27 - t) * 0.012));
  // The cup shows the crema as it builds.
  const engine = useMemo(() => createPourEngine(0.5), []);
  const lastTone = useRef(-1);
  useEffect(() => {
    if (Math.abs(crema - lastTone.current) > 0.03) {
      lastTone.current = crema;
      engine.setCrema(crema);
    }
  }, [engine, crema]);
  // Stream colour: dark at first, golden, then blonding as the puck runs out.
  const tone = clamp01(flowT / 22 + (ratio > 1.8 ? (ratio - 1.8) * 0.8 : 0));
  useWorld(world, {
    shotRunning: run,
    flowing: run && t > firstDrip,
    shot: yieldG / 36,
    cremaTone: crema,
    streamTone: tone,
    channel: channel - 1,
    engine,
  });
  const target = [Math.round(dose * 1.8), Math.round(dose * 2.2)];
  let note = '';
  let advice = '';
  if (stopped) {
    if (ratio < 1.6) note = 'Stopped early: a short, syrupy ristretto.';
    else if (ratio > 2.4) note = 'Ran long: thin and a little bitter.';
    if (t < 23) advice = `Fast at ${t.toFixed(0)} s, so it'll taste sour. Grind finer.`;
    else if (t > 34) advice = `Slow at ${t.toFixed(0)} s, so it'll taste bitter. Grind coarser.`;
    else if (!note) note = `Balanced: ${t.toFixed(0)} s for 1:${ratio.toFixed(1)}.`;
    if (channel > 1.15) advice += `${advice ? ' ' : ''}It spurted: the puck channelled.`;
  }
  const ratioScore = clamp01(1 - Math.abs(ratio - 2) / 0.8);
  const timeScore = clamp01(1 - Math.max(0, Math.abs(t - 28.5) - 3.5) / 10);
  return (
    <Stage title="Pull the shot" hint="Start the Bambino Plus and stop at about double the dose. Aim for 25 to 32 seconds (shown 3× faster).">
      <Meter value={yieldG} max={dose * 3.2} lo={target[0]} hi={target[1]} unit=" g" />
      <p className="text-sm tabular-nums text-cloud-dark dark:text-cloud-light">
        {t.toFixed(0)} s · 1:{ratio.toFixed(1)}
        {run && t < firstDrip && (t < 4 ? ' · pre-infusing…' : ' · waiting for the first drips…')}
      </p>
      {note && <p className="text-sm text-slate-900 dark:text-ivory-light">{note}</p>}
      {advice && <p className="text-sm text-accent">{advice}</p>}
      <div className="flex flex-wrap gap-3">
        {!stopped ? (
          <button
            type="button"
            className={btn}
            onClick={() => {
              if (run) setStopped(true);
              else startedAt.current = performance.now();
              setRun(!run);
            }}
          >
            {run ? 'Stop' : 'Start shot'}
          </button>
        ) : (
          <>
            <button
              type="button"
              className={btn}
              onClick={() => onNext({ ratio, shotTime: t, pull: ratioScore * 0.55 + timeScore * 0.45, crema })}
            >
              Next →
            </button>
            <button type="button" className={btnGhost} onClick={onRedial}>
              Dial in and pull again
            </button>
          </>
        )}
      </div>
    </Stage>
  );
}

// ---------- 4. Steam ----------
// Two phases, as on a real wand: stretch (tip just at the surface, air goes in with a chirp)
// while the milk is still cool, then texture (tip sunk a little, the milk spins and the
// bubbles break down into microfoam) up to 55-65 °C.
function Steam({ world, onNext }) {
  const [on, setOn] = useState(false);
  const [tip, setTip] = useState('surface');
  const [m, setM] = useState({ temp: 4, air: 0, coarse: 0.35 });
  useTicker(on, (dt) =>
    setM((x) => {
      const temp = Math.min(95, x.temp + dt * 7.5);
      let { air, coarse } = x;
      if (tip === 'surface') {
        air = Math.min(0.9, air + dt * 0.11);
        // Air let in once the milk is warm makes big, stiff bubbles.
        coarse += dt * (temp > 38 ? 0.16 : 0.03);
      } else {
        coarse -= dt * 0.13;
      }
      // Past 70 °C the milk proteins give up and the foam falls apart.
      if (temp > 70) coarse += dt * 0.12;
      return { temp, air, coarse: clamp01(coarse) };
    }),
  );
  useWorld(world, { steaming: on, tip, temp: m.temp, stretch: m.air, shotRunning: false, flowing: false });
  const foam = clamp01(m.air / 0.55);
  const silk = clamp01(1 - m.coarse - Math.max(0, m.air - 0.45) * 1.2);
  let note = '';
  if (on) note = tip === 'surface' ? 'Chirp, chirp: air going in.' : 'Rolling: polishing the bubbles into microfoam.';
  else if (m.temp > 70) note = 'Scalded. The foam is breaking down and the sweetness is gone.';
  else if (m.temp > 4) {
    if (m.air < 0.12) note = 'Hardly stretched: flat milk won’t carry art.';
    else if (m.air > 0.45) note = 'Very stiff foam: more cappuccino than latte.';
    else if (silk < 0.55) note = 'Big bubbles: sink the tip and roll it longer.';
    else if (m.temp >= 55 && m.temp <= 65) note = 'Glossy and silky. Ready to pour.';
  }
  const stretchScore = clamp01(1 - Math.max(0, Math.abs(m.air - 0.27) - 0.08) / 0.2);
  const tempScore = clamp01(1 - Math.max(0, Math.abs(m.temp - 60) - 5) / 15);
  return (
    <Stage
      title="Steam the milk"
      hint="Stretch first with the tip at the surface until the milk grows about a quarter, before it gets warm. Then sink the tip to spin it into silky microfoam, and stop at 55 to 65 °C."
    >
      <div>
        <p className="mb-1 text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">Temperature</p>
        <Meter value={m.temp} max={90} lo={55} hi={65} unit=" °C" digits={0} />
      </div>
      <div>
        <p className="mb-1 text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">Foam (volume added)</p>
        <Meter value={m.air * 100} max={70} lo={20} hi={35} unit="%" digits={0} />
      </div>
      {note && <p className="text-sm text-slate-900 dark:text-ivory-light">{note}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={btn} onClick={() => setOn(!on)}>
          {on ? 'Steam off' : 'Steam on'}
        </button>
        <div role="group" aria-label="Wand tip" className="inline-flex rounded-full border border-ivory-dark dark:border-slate-600 p-1">
          {[
            ['surface', 'Stretch'],
            ['deep', 'Texture'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tip === id}
              onClick={() => setTip(id)}
              className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                tip === id ? 'bg-slate-900 text-ivory-light dark:bg-ivory-light dark:text-slate-900' : 'text-cloud-dark dark:text-cloud-light'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={btnGhost}
        disabled={on || m.temp < 30}
        onClick={() =>
          onNext({
            steam: tempScore * 0.4 + stretchScore * 0.3 + silk * 0.3,
            milk: { silk: Math.max(0.15, silk), foam },
            milkTemp: m.temp,
          })
        }
      >
        Next →
      </button>
    </Stage>
  );
}

// ---------- 5. Pour (the drawing happens on the cup in the 3D scene) ----------
const TECHNIQUES = [
  ['Heart', 'Drop in close at the back of the cup and hold still while a circle grows. Near the top, lift a little and pull forward through it.'],
  ['Rosetta', 'Drop in close near the middle, wiggle side to side while slowly drawing back toward you, then lift and cut forward through the leaves.'],
  ['Tulip', 'Pour a blob, stop, pour another just behind it so it pushes the first one forward, repeat, then lift and cut through.'],
];

function Pour({ world, crema, milk, onNext }) {
  const [cup, setCup] = useState(0);
  const engine = useMemo(() => createPourEngine(crema, milk), [crema, milk, cup]);
  const [view, setView] = useState({ fill: 0, h: 1, surf: 0, auto: true });
  useEffect(() => {
    world.current.engine = engine;
    world.current.steaming = false;
  }, [world, engine]);
  useTicker(true, () => {
    const st = engine.st;
    const next = { fill: Math.round(st.fill * 50) / 50, h: Math.round(st.h * 20) / 20, surf: Math.round(engine.surfacing() * 10) / 10, auto: st.auto };
    setView((v) => (v.fill === next.fill && v.h === next.h && v.surf === next.surf && v.auto === next.auto ? v : next));
  });
  // Keyboard and wheel raise and lower the pitcher.
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'ArrowUp') engine.nudgeHeight(0.12);
      else if (e.key === 'ArrowDown') engine.nudgeHeight(-0.12);
      else return;
      e.preventDefault();
    };
    const wheel = (e) => {
      if (!e.target.closest?.('[data-latte-scene]')) return;
      e.preventDefault();
      engine.nudgeHeight(e.deltaY < 0 ? 0.08 : -0.08);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
    };
  }, [engine]);

  const { fill, surf } = view;
  let phase = 'Press and hold on the cup to pour, and move to steer the pitcher.';
  if (fill >= 1) phase = "Cup's full. Serve it.";
  else if (surf > 0.4) phase = 'Foam is surfacing. Hold still for a heart, wiggle for a rosetta, lift and pull through to finish.';
  else if (fill > 0.45 && view.h > 0.45) phase = 'Bring the pitcher down close to the surface and the white will come up.';
  else if (fill > 0.02) phase = 'Mixing: pour high, thin and steady into the centre so the milk dives under the crema.';

  return (
    <Stage title="Pour" hint={phase}>
      <Meter value={fill * 100} max={100} unit="% full" digits={0} />
      <div>
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">
          <span>Pitcher height</span>
          <label className="flex items-center gap-1.5 normal-case tracking-normal">
            <input type="checkbox" checked={view.auto} onChange={(e) => (e.target.checked ? engine.setAuto() : engine.nudgeHeight(0))} />
            Auto
          </label>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button type="button" className={btnGhost} onClick={() => engine.nudgeHeight(-0.15)}>
            Closer
          </button>
          <div className="relative h-2 flex-1 rounded-full bg-ivory-dark dark:bg-slate-700">
            <span className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width]" style={{ width: `${view.h * 100}%` }} />
          </div>
          <button type="button" className={btnGhost} onClick={() => engine.nudgeHeight(0.15)}>
            Higher
          </button>
        </div>
        <p className="mt-1.5 text-xs text-cloud-dark dark:text-cloud-light">Mouse wheel or ↑ ↓ also work while you pour.</p>
      </div>
      <details className="text-sm text-cloud-dark dark:text-cloud-light">
        <summary className="cursor-pointer text-slate-900 dark:text-ivory-light">How to pour a heart, rosetta or tulip</summary>
        <ul className="mt-2 space-y-2">
          {TECHNIQUES.map(([name, how]) => (
            <li key={name}>
              <span className="font-medium text-slate-900 dark:text-ivory-light">{name}.</span> {how}
            </li>
          ))}
        </ul>
      </details>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={btn}
          disabled={fill < 0.5}
          onClick={() => {
            engine.st.done = true;
            engine.st.down = false;
            const j = engine.judge();
            onNext({
              art: j.score,
              pattern: j.pattern,
              image: engine.snapshot(),
              // Small copy for the wall
              thumb: engine.snapshot(200, 'image/webp', 0.85),
            });
          }}
        >
          Serve
        </button>
        <button type="button" className={btnGhost} onClick={() => setCup((c) => c + 1)}>
          New cup
        </button>
      </div>
    </Stage>
  );
}

// ---------- Result ----------
function Done({ res, onRestart, onSaved }) {
  const parts = [
    ['Dose', res.grind],
    ['Tamp', res.tamp],
    ['Shot', res.pull],
    ['Milk', res.steam],
    ['Art', res.art],
  ];
  const total = Math.round((parts.reduce((a, [, v]) => a + v, 0) / parts.length) * 100);
  let verdict = 'Maybe stick to drip coffee.';
  const article = /^[AEIOU]/.test(res.pattern ?? '') ? 'an' : 'a';
  if (total >= 85) verdict = 'Café quality.';
  else if (total >= 65) verdict = 'Solid home barista.';
  else if (total >= 40) verdict = 'Drinkable.';
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <img src={res.image} alt="Your latte from above" className="w-40 h-40 flex-shrink-0" />
      <div>
        <p className="text-3xl font-light text-slate-900 dark:text-ivory-light">
          {total}
          <span className="text-base text-cloud-dark dark:text-cloud-light"> / 100</span>
        </p>
        <p className="text-cloud-dark dark:text-cloud-light">{verdict}</p>
        {res.pattern && (
          <p className="mt-1 text-sm text-slate-900 dark:text-ivory-light">
            {res.pattern === 'No art' ? 'No art surfaced this time.' : res.pattern === 'Blob' ? 'You poured a blob.' : `You poured ${article} ${res.pattern.toLowerCase()}.`}
          </p>
        )}
        {res.shotTime != null && (
          <p className="mt-1 text-xs tabular-nums text-cloud-dark dark:text-cloud-light">
            {res.dose?.toFixed(1)} g in, {(res.ratio * res.dose).toFixed(0)} g out in {res.shotTime.toFixed(0)} s · milk at {res.milkTemp?.toFixed(0)} °C
          </p>
        )}
        <ul className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
          {parts.map(([k, v]) => (
            <li
              key={k}
              className="rounded-full border border-ivory-dark dark:border-slate-600 px-3 py-1 text-slate-900 dark:text-ivory-light"
            >
              {k} {Math.round(v * 100)}
            </li>
          ))}
        </ul>
        <SaveLatte res={res} total={total} verdict={verdict} onSaved={onSaved} />
        <button type="button" className={`${btnGhost} mt-4`} onClick={onRestart}>
          Make another
        </button>
      </div>
    </div>
  );
}

// Name and save the latte to the public wall, then share a picture card of it.
function SaveLatte({ res, total, verdict, onSaved }) {
  const [name, setName] = useState(lastName);
  const [status, setStatus] = useState('idle'); // idle | saving | saved
  const [error, setError] = useState('');
  const [rank, setRank] = useState(null);
  const [shareNote, setShareNote] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setStatus('saving');
    setError('');
    try {
      const { latte, rank: r } = await saveLatte({
        name,
        image: res.thumb ?? res.image,
        parts: { grind: res.grind, tamp: res.tamp, pull: res.pull, steam: res.steam, art: res.art },
      });
      setRank(r);
      setName(latte.name);
      setStatus('saved');
      onSaved(latte.id);
    } catch (err) {
      setError(err.message);
      setStatus('idle');
    }
  };

  const share = async () => {
    const how = await shareCard({ image: res.image, name: name.trim() || 'My', score: total, verdict }, { name, score: total });
    setShareNote(how === 'downloaded' ? 'Saved the picture to your downloads.' : '');
  };

  if (status === 'saved') {
    return (
      <div className="mt-6 rounded-2xl border border-ivory-dark dark:border-slate-700 bg-ivory dark:bg-slate-800/60 px-4 py-4">
        <p className="text-sm text-slate-900 dark:text-ivory-light">
          <span className="font-medium">On the wall{rank ? ` at #${rank}` : ''}.</span> Scroll down to find it.
        </p>
        <button type="button" className={`${btn} mt-3`} onClick={share}>
          Share it
        </button>
        {shareNote && <p className="mt-2 text-xs text-cloud-dark dark:text-cloud-light">{shareNote}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mt-6 text-left">
      <label htmlFor="latte-name" className="block text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">
        Put it on the wall
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="latte-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="Your name"
          autoComplete="nickname"
          className="min-w-0 flex-1 rounded-full border border-ivory-dark dark:border-slate-600 bg-ivory-light dark:bg-slate-900 px-4 py-2.5 text-sm text-slate-900 dark:text-ivory-light placeholder:text-cloud focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
        <button type="submit" className={btn} disabled={!name.trim() || status === 'saving'}>
          {status === 'saving' ? 'Saving…' : 'Save'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-700 dark:text-red-400">{error}</p>}
      <button
        type="button"
        onClick={share}
        className="mt-3 text-sm text-cloud-dark hover:text-slate-900 dark:text-cloud-light dark:hover:text-ivory-light underline underline-offset-4 decoration-ivory-dark"
      >
        Or just share the picture
      </button>
      {shareNote && <p className="mt-1 text-xs text-cloud-dark dark:text-cloud-light">{shareNote}</p>}
    </form>
  );
}

const STEPS = ['Grind', 'Tamp', 'Pull', 'Steam', 'Pour'];

const hasWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
};

export default function LatteGame() {
  const [stage, setStage] = useState(0);
  const [res, setRes] = useState({});
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(null);
  // Grind setting survives between shots, like the dial on a real grinder. Each session's
  // beans want a slightly different setting.
  const [setup, setSetup] = useState(() => ({ grind: 5, ideal: 3.5 + Math.round(Math.random() * 6) / 2, shots: 0 }));
  const world = useRef({ stage: 0 });
  const webgl = useMemo(hasWebGL, []);
  const sound = useCoffeeSound(world);
  useEffect(() => {
    world.current.stage = stage;
  }, [stage]);

  const next = (patch) => {
    setRes((r) => ({ ...r, ...patch }));
    setStage((s) => s + 1);
  };
  const restart = () => {
    world.current = { stage: 0 };
    setRes({});
    setStage(0);
    setRound((r) => r + 1);
  };
  // Back to the grinder after a shot, keeping the dial where it was.
  const redial = () => {
    setSetup((s) => ({ ...s, shots: s.shots + 1 }));
    restart();
  };

  return (
    <div onPointerDownCapture={sound.unlock} onKeyDownCapture={sound.unlock}>
    <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:h-[min(40rem,calc(100dvh-8rem))]">
      <div data-latte-scene className="relative h-[46svh] min-h-[16rem] lg:h-full bg-[#e9e6e0]">
        {webgl ? (
          <Suspense
            fallback={<p className="absolute inset-0 grid place-items-center text-sm text-cloud-dark">Setting up the bar…</p>}
          >
            <CoffeeScene world={world} pouring={stage === 4} />
          </Suspense>
        ) : (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-cloud-dark">
            Your browser can't show the 3D view, but the game still works.
          </p>
        )}
        <button
          type="button"
          onClick={sound.toggle}
          aria-label={sound.muted ? 'Turn sound on' : 'Mute sound'}
          aria-pressed={!sound.muted}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/70 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {sound.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      <aside className="flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-ivory-dark dark:border-slate-800">
        {/* Progress through the five steps */}
        <div className="px-5 sm:px-6 pt-5 lg:pt-6">
          <ol className="flex gap-1.5" aria-label="Steps">
            {STEPS.map((s, i) => (
              <li
                key={s}
                aria-current={i === stage ? 'step' : undefined}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
                  i < stage ? 'bg-accent' : i === stage ? 'bg-accent/45' : 'bg-ivory-dark dark:bg-slate-700'
                }`}
              >
                <span className="sr-only">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">
            {stage < STEPS.length ? `Step ${stage + 1} of ${STEPS.length}` : 'Served'}
          </p>
        </div>
        <div className="flex-1 min-h-0 lg:overflow-y-auto px-5 sm:px-6 pt-3 pb-8" key={round}>
          {stage === 0 && <Grind world={world} setup={setup} onSetup={(p) => setSetup((s) => ({ ...s, ...p }))} onNext={next} />}
          {stage === 1 && <Tamp world={world} onNext={next} />}
          {stage === 2 && <Pull world={world} dose={res.dose} tamp={res.tamp} setup={setup} onNext={next} onRedial={redial} />}
          {stage === 3 && <Steam world={world} onNext={next} />}
          {stage === 4 && <Pour world={world} crema={res.crema} milk={res.milk} onNext={next} />}
          {stage === 5 && <Done res={res} onRestart={restart} onSaved={setSaved} />}
        </div>
      </aside>
    </div>
    <LatteWall refresh={saved} highlight={saved} />
    </div>
  );
}
