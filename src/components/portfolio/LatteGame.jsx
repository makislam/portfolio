import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { clamp01, createPourEngine } from './latte/sim';
import LatteBoard, { SaveLatte } from './latte/LatteBoard';

// A home-barista game: grind, tamp, pull a shot, steam milk, then pour latte art.
// The controls live below a 3D scene (latte/CoffeeScene) that the camera flies around;
// stages share live state with the scene through the mutable `world` ref.

const CoffeeScene = lazy(() => import('./latte/CoffeeScene'));

const btn =
  'rounded-full bg-accent text-ivory-light px-4 py-2 text-sm font-medium select-none transition-opacity disabled:opacity-40 disabled:cursor-not-allowed';
const btnGhost =
  'rounded-full border border-ivory-dark dark:border-slate-600 text-slate-800 dark:text-ivory-light px-4 py-2 text-sm select-none disabled:opacity-40 disabled:cursor-not-allowed';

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
      <h4 className="text-lg font-medium text-slate-900 dark:text-ivory-light">{title}</h4>
      <p className="mt-1 mb-4 text-sm text-cloud-dark dark:text-cloud-light">{hint}</p>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

// ---------- 1. Grind ----------
function Grind({ world, onNext }) {
  const [dose, hold, setHold, dump] = useHeld(3.2, 24, 0);
  useWorld(world, { dose, grinding: hold, tamped: false });
  return (
    <Stage title="Grind" hint="Hold to grind on the Opus 2 into the portafilter. Aim for an 18 g dose.">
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

// ---------- 2. Tamp ----------
function Tamp({ world, onNext }) {
  const [t, setT] = useState(0);
  const [locked, setLocked] = useState(null);
  useTicker(locked === null, (dt) => setT((x) => x + dt));
  // The 3D tamper shows this angle, so what you see is what gets scored.
  const angle = Math.sin(t * 2.4) * 10;
  useWorld(world, { tampLive: angle, tampLocked: locked !== null, tampAngle: locked ?? 0, tamped: locked !== null });
  const level = locked !== null && Math.abs(locked) < 2;
  return (
    <Stage title="Tamp" hint="The tamper rocks side to side. Press when it's level.">
      {locked !== null && (
        <p className="text-sm text-slate-900 dark:text-ivory-light">
          {level ? 'Level. Nice.' : `Off by ${Math.abs(locked).toFixed(1)}°: that shot might channel.`}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {locked === null ? (
          <button type="button" className={btn} onClick={() => setLocked(angle)}>
            Tamp
          </button>
        ) : (
          <>
            <button type="button" className={btnGhost} onClick={() => setLocked(null)}>
              Again
            </button>
            <button type="button" className={btn} onClick={() => onNext({ tamp: clamp01(1 - Math.abs(locked) / 10) })}>
              Lock in →
            </button>
          </>
        )}
      </div>
    </Stage>
  );
}

// ---------- 3. Pull the shot ----------
function Pull({ world, dose, tamp, onNext }) {
  const [t, setT] = useState(0);
  const [run, setRun] = useState(false);
  const [stopped, setStopped] = useState(false);
  const startedAt = useRef(0);
  // Heavier doses run slower; an uneven tamp channels and runs fast.
  const rate = 1.5 * (18 / dose) ** 1.5 * (1 + (1 - tamp) * 0.4);
  const yieldG = Math.max(0, t - 6) * rate;
  // Shot clock from wall time (4x speed), so slow frames don't stall it.
  useTicker(run, () => setT(Math.min(60, ((performance.now() - startedAt.current) / 1000) * 4)));
  useEffect(() => {
    if (run && t >= 60) {
      setRun(false);
      setStopped(true);
    }
  }, [run, t]);
  const ratio = yieldG / dose;
  const crema = Math.max(0.15, Math.min(0.85, 0.5 + (ratio - 2) * 0.45));
  useWorld(world, { shotRunning: run, flowing: run && t > 6, shot: yieldG / 36, cremaTone: crema });
  const target = [Math.round(dose * 1.8), Math.round(dose * 2.2)];
  let note = '';
  if (stopped) {
    if (ratio < 1.6) note = 'Ristretto territory: strong and syrupy.';
    else if (ratio > 2.4) note = 'Ran long: a bit thin and bitter.';
    else note = 'A balanced shot.';
  }
  return (
    <Stage title="Pull the shot" hint="Start the Bambino Plus and stop it at about a 1:2 ratio (sped up 4×).">
      <Meter value={yieldG} max={dose * 3.2} lo={target[0]} hi={target[1]} unit=" g" />
      <p className="text-sm text-cloud-dark dark:text-cloud-light">
        {t.toFixed(0)} s · ratio 1:{ratio.toFixed(1)}
        {run && t < 6 && ' · pre-infusing…'}
      </p>
      {note && <p className="text-sm text-slate-900 dark:text-ivory-light">{note}</p>}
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
          <button
            type="button"
            className={btn}
            onClick={() => onNext({ ratio, pull: clamp01(1 - Math.abs(ratio - 2) / 0.8), crema })}
          >
            Next →
          </button>
        )}
      </div>
    </Stage>
  );
}

// ---------- 4. Steam ----------
function Steam({ world, onNext }) {
  const [temp, hold, setHold] = useHeld(13, 90, 4);
  useWorld(world, { steaming: hold, temp, shotRunning: false, flowing: false });
  let note = '';
  if (!hold && temp > 4) {
    if (temp > 70) note = 'Scalded. The foam will be bubbly and flat.';
    else if (temp < 50) note = 'Still a bit cool.';
    else if (temp >= 55 && temp <= 65) note = 'Silky microfoam.';
  }
  return (
    <Stage title="Steam the milk" hint="Hold to steam. Let go between 55 and 65 °C: hot enough, still sweet.">
      <Meter value={temp} max={90} lo={55} hi={65} unit=" °C" digits={0} />
      {note && <p className="text-sm text-slate-900 dark:text-ivory-light">{note}</p>}
      <div className="flex flex-wrap gap-3">
        <HoldButton onChange={setHold}>{hold ? 'Steaming…' : 'Hold to steam'}</HoldButton>
        <button
          type="button"
          className={btnGhost}
          disabled={hold || temp < 30}
          onClick={() =>
            onNext({
              steam: clamp01(1 - Math.abs(temp - 60) / 20),
              milkQ: Math.max(0.4, Math.min(1, 1 - Math.max(0, temp - 65) / 25 - Math.max(0, 50 - temp) / 60)),
            })
          }
        >
          Next →
        </button>
      </div>
    </Stage>
  );
}

// ---------- 5. Pour (the drawing happens on the cup in the 3D scene) ----------
function Pour({ world, crema, milkQ, onNext }) {
  const [cup, setCup] = useState(0);
  const engine = useMemo(() => createPourEngine(crema, milkQ), [crema, milkQ, cup]);
  const [fill, setFill] = useState(0);
  useEffect(() => {
    world.current.engine = engine;
    world.current.steaming = false;
  }, [world, engine]);
  useTicker(true, () => {
    const f = Math.round(engine.st.fill * 50) / 50;
    setFill((x) => (x === f ? x : f));
  });

  let hint = 'Press and hold on the cup to pour, and move to steer the pitcher.';
  if (fill >= 1) hint = "Cup's full. Serve it up.";
  else if (fill > 0.4) hint = 'The foam is surfacing. Wiggle side to side, then drag through the middle to finish.';
  else if (fill > 0.02) hint = 'Pouring high into the centre: the milk dives under the crema until the cup is about half full.';

  return (
    <Stage title="Pour" hint={hint}>
      <Meter value={fill * 100} max={100} unit="% full" digits={0} />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={btn}
          disabled={fill < 0.5}
          onClick={() => {
            engine.st.done = true;
            engine.st.down = false;
            onNext({ art: engine.score(), image: engine.snapshot() });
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
function Done({ res, onRestart, boardOpen, onSaved }) {
  const parts = [
    ['Dose', res.grind],
    ['Tamp', res.tamp],
    ['Shot', res.pull],
    ['Milk', res.steam],
    ['Art', res.art],
  ];
  const total = Math.round((parts.reduce((a, [, v]) => a + v, 0) / parts.length) * 100);
  let verdict = 'Maybe stick to drip coffee.';
  if (total >= 85) verdict = 'Café quality.';
  else if (total >= 65) verdict = 'Solid home barista.';
  else if (total >= 40) verdict = 'Drinkable.';
  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <img src={res.image} alt="Your latte from above" className="w-36 h-36 flex-shrink-0" />
      <div className="text-center sm:text-left">
        <p className="text-3xl font-light text-slate-900 dark:text-ivory-light">
          {total}
          <span className="text-base text-cloud-dark dark:text-cloud-light"> / 100</span>
        </p>
        <p className="text-cloud-dark dark:text-cloud-light">{verdict}</p>
        <ul className="mt-3 flex flex-wrap justify-center sm:justify-start gap-2 text-sm">
          {parts.map(([k, v]) => (
            <li
              key={k}
              className="rounded-full border border-ivory-dark dark:border-slate-600 px-3 py-1 text-slate-900 dark:text-ivory-light"
            >
              {k} {Math.round(v * 100)}
            </li>
          ))}
        </ul>
        {boardOpen && <SaveLatte res={res} total={total} btn={btn} onSaved={onSaved} />}
        <button type="button" className={`${boardOpen ? btnGhost : btn} mt-4`} onClick={onRestart}>
          Make another
        </button>
      </div>
    </div>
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
  const world = useRef({ stage: 0 });
  // Shared board: null until the first load says whether it is set up.
  const [boardOpen, setBoardOpen] = useState(null);
  const [mine, setMine] = useState(null);
  const [boardKey, setBoardKey] = useState(0);
  const webgl = useMemo(hasWebGL, []);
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

  return (
    <div className="rounded-xl overflow-hidden bg-ivory-light dark:bg-slate-900 border border-ivory-dark dark:border-slate-700">
      <div className="relative h-[300px] sm:h-[380px] md:h-[420px] bg-[#e9e6e0]">
        {webgl ? (
          <Suspense
            fallback={<p className="absolute inset-0 grid place-items-center text-sm text-cloud-dark">Setting up the bar…</p>}
          >
            <CoffeeScene world={world} pouring={stage === 4} />
          </Suspense>
        ) : (
          <p className="absolute inset-0 grid place-items-center text-sm text-cloud-dark">
            Your browser can't show the 3D view, but the game still works.
          </p>
        )}
        <ol className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5 text-xs">
          {STEPS.map((s, i) => (
            <li
              key={s}
              className={`rounded-full px-2.5 py-1 backdrop-blur ${
                i === stage ? 'bg-accent text-ivory-light' : i < stage ? 'bg-white/70 text-slate-900' : 'bg-white/40 text-slate-600'
              }`}
            >
              {i + 1}. {s}
            </li>
          ))}
        </ol>
      </div>
      <div className="p-4 md:p-5" key={round}>
        {stage === 0 && <Grind world={world} onNext={next} />}
        {stage === 1 && <Tamp world={world} onNext={next} />}
        {stage === 2 && <Pull world={world} dose={res.dose} tamp={res.tamp} onNext={next} />}
        {stage === 3 && <Steam world={world} onNext={next} />}
        {stage === 4 && <Pour world={world} crema={res.crema} milkQ={res.milkQ} onNext={next} />}
        {stage === 5 && (
          <Done
            res={res}
            onRestart={restart}
            boardOpen={boardOpen}
            onSaved={(entry) => {
              setMine(entry.id);
              setBoardKey((k) => k + 1);
            }}
          />
        )}
      </div>
      <LatteBoard refreshKey={boardKey} mineId={mine} onAvailability={setBoardOpen} />
    </div>
  );
}
