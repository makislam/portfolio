// Procedural sound for the espresso bar, synthesised with Web Audio (no sample files).
// It reads the same mutable `world` object as the 3D scene once per frame: continuous layers
// (grinder motor, vibratory pump, espresso trickle, steam wand, milk pour) follow the state,
// and one-shots (dial clicks, tamp, portafilter lock, cup on saucer...) fire on transitions.
//
// Layers, and the real sound each one models:
//   grinder   geared DC motor hum + gear whine, burrs crunching beans (band noise + crackle)
//   pump      Ulka-style vibratory pump: a 50 Hz buzz and a rattle amplitude-modulated at 50 Hz,
//             pulsing softly during pre-infusion and straining once the puck is under pressure
//   espresso  thin trickle into the cup, with drips (bubble "plips" rise in pitch) at the
//             start and when the stream thins out, and spurts when the puck channels
//   steam     hiss from the tip; with the tip at the surface, paper-tearing chirps as air is
//             drawn in; sunk in the milk, a muffled roar; past ~65 °C a rising milk screech
//   pour      a soft gurgle whose resonance climbs as the cup fills (the shrinking air column),
//             splashier when the pitcher is held high

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const rand = (a, b) => a + Math.random() * (b - a);

export function createCoffeeAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const sr = ctx.sampleRate;

  const master = ctx.createGain();
  master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);

  // ---------- Building blocks ----------
  const makeBuffer = (seconds, fn) => {
    const b = ctx.createBuffer(1, Math.floor(sr * seconds), sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = fn(i);
    return b;
  };
  const white = makeBuffer(2, () => Math.random() * 2 - 1);
  let br = 0;
  const brown = makeBuffer(2, () => {
    br = (br + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    return br * 3.5;
  });
  // Sparse random impulses: individual beans cracking between the burrs.
  const crackle = makeBuffer(1.5, () => (Math.random() < 0.006 ? Math.random() * 2 - 1 : 0));

  const gain = (v = 0) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const filter = (type, freq, Q = 0.7, dB) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = Q;
    if (dB != null) f.gain.value = dB;
    return f;
  };
  const osc = (type, freq) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.start();
    return o;
  };
  // Each looping noise starts at a random offset so layers don't share a waveform.
  const loop = (buf, rate = 1) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, Math.random() * buf.duration);
    return s;
  };
  const chain = (...nodes) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  };
  const to = (param, v, tau = 0.05) => param.setTargetAtTime(v, ctx.currentTime, tau);

  // ---------- Grinder ----------
  const motorLp = filter('lowpass', 650, 0.9);
  const motorA = osc('sawtooth', 30);
  const motorB = osc('square', 60);
  motorB.detune.value = 9;
  motorA.connect(motorLp);
  chain(motorB, gain(0.25), motorLp);
  const motorG = chain(motorLp, gain());
  motorG.connect(master);
  const whine = osc('sine', 300);
  const whineG = chain(whine, gain());
  whineG.connect(master);
  const burrBp = filter('bandpass', 2200, 0.7);
  const burrG = chain(loop(white), burrBp, gain());
  burrG.connect(master);
  const crunchSrc = loop(crackle);
  const crunchG = chain(crunchSrc, filter('highpass', 900), gain());
  crunchG.connect(master);

  // ---------- Pump ----------
  const pumpLp = filter('lowpass', 300, 3);
  const pumpG = chain(osc('square', 50), pumpLp, gain());
  pumpG.connect(master);
  // Rattle: band noise amplitude-modulated at the pump's 50 Hz stroke.
  const rattleAm = gain(0.5);
  chain(osc('sine', 50), gain(0.5)).connect(rattleAm.gain);
  const rattleBp = filter('bandpass', 260, 1.2);
  const rattleG = chain(loop(white), rattleBp, rattleAm, gain());
  rattleG.connect(master);

  // ---------- Espresso trickle ----------
  const flowBp = filter('bandpass', 1300, 1.4);
  const flowG = chain(loop(white), flowBp, gain());
  flowG.connect(master);

  // ---------- Steam wand ----------
  const hissLp = filter('lowpass', 12000, 0.5);
  const hissG = chain(loop(white), filter('highpass', 2200, 0.6), filter('peaking', 6500, 1, 5), hissLp, gain());
  hissG.connect(master);
  const roarLp = filter('lowpass', 420, 0.8);
  const roarG = chain(loop(brown), roarLp, gain());
  roarG.connect(master);
  const chirpBp = filter('bandpass', 1800, 3);
  const chirpG = chain(loop(white), chirpBp, gain());
  chirpG.connect(master);
  const scream = osc('sine', 1800);
  chain(osc('sine', 5.5), gain(18)).connect(scream.frequency);
  const screamG = chain(scream, gain());
  screamG.connect(master);

  // ---------- Milk pour ----------
  const pourLp = filter('lowpass', 700, 0.6);
  const pourRes = filter('peaking', 500, 5, 11);
  const pourG = chain(loop(white), pourLp, pourRes, gain());
  pourG.connect(master);
  const splashG = chain(loop(white), filter('bandpass', 3200, 0.8), gain());
  splashG.connect(master);

  // ---------- One-shots ----------
  // Exponential decay envelope on a fresh gain node feeding the master.
  const envGain = (t, peak, attack, decay) => {
    const g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + attack, decay / 4);
    g.connect(master);
    return g;
  };
  const stopAt = (node, t) => {
    node.stop(t);
    node.onended = () => node.disconnect();
  };
  // Struck object: a few inharmonic partials, the higher ones dying faster.
  const strike = (partials, decay, vol, delay = 0) => {
    const t = ctx.currentTime + delay;
    partials.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f * rand(0.985, 1.015);
      o.connect(envGain(t, vol / (1 + i * 0.6), 0.002, decay / (1 + i * 0.5)));
      o.start(t);
      stopAt(o, t + decay * 1.5);
    });
  };
  const burst = (type, freq, Q, decay, vol, delay = 0, attack = 0.002) => {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = white;
    chain(s, filter(type, freq, Q), envGain(t, vol, attack, decay));
    s.start(t, Math.random());
    stopAt(s, t + attack + decay * 1.5);
  };
  // Low body thump with a falling pitch.
  const thud = (f0, f1, decay, vol, delay = 0) => {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + decay);
    o.connect(envGain(t, vol, 0.003, decay));
    o.start(t);
    stopAt(o, t + decay * 1.5);
  };
  // A drop into liquid: the bubble it traps rings with a quickly rising pitch.
  const plip = (vol, delay = 0) => {
    const t = ctx.currentTime + delay;
    const f = rand(650, 1500);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * rand(1.6, 2.2), t + 0.05);
    o.connect(envGain(t, vol, 0.001, 0.06));
    o.start(t);
    stopAt(o, t + 0.1);
  };

  const sfx = {
    dialClick: () => {
      burst('bandpass', 3800, 2, 0.012, 0.25);
      strike([2300], 0.02, 0.04);
    },
    button: () => {
      burst('bandpass', 1900, 1.5, 0.014, 0.22);
      strike([1150], 0.025, 0.03);
    },
    stir: () => {
      // Needles scraping through the grounds, ticking the basket wall now and then.
      for (let i = 0; i < 12; i++) {
        const d = i * rand(0.06, 0.09);
        burst('bandpass', rand(2500, 5000), 1.5, rand(0.03, 0.07), rand(0.05, 0.1), d, 0.01);
        if (Math.random() < 0.3) strike([rand(4200, 5200), 7100], 0.05, 0.015, d);
      }
    },
    tamp: () => {
      thud(150, 55, 0.1, 0.4);
      burst('lowpass', 1200, 0.7, 0.05, 0.25);
      burst('bandpass', 900, 1, 0.12, 0.08, 0.005, 0.01); // grounds compacting
      strike([3300, 5200], 0.05, 0.04, 0.02); // the spring tamper's calibrated click
    },
    lockIn: (delay) => {
      strike([520, 1240, 1980, 2870], 0.35, 0.07, delay); // lugs meet the group head
      burst('bandpass', 2400, 1.2, 0.18, 0.07, delay + 0.06, 0.05); // twist against the gasket
      thud(220, 160, 0.05, 0.12, delay + 0.25);
    },
    knock: (delay = 0) => {
      // Portafilter on the knock box's rubber bar, the puck dropping out.
      thud(95, 45, 0.18, 0.5, delay);
      burst('lowpass', 600, 0.7, 0.1, 0.3, delay);
      thud(70, 40, 0.12, 0.25, delay + 0.09);
      for (let i = 0; i < 4; i++) burst('bandpass', rand(800, 1800), 1, 0.03, 0.04, delay + 0.1 + i * 0.03);
    },
    cupDown: (delay) => {
      strike([2350, 3870, 5600, 7400], 0.18, 0.05, delay);
      thud(300, 200, 0.04, 0.08, delay);
    },
    steamOn: () => {
      burst('highpass', 1800, 0.6, 0.35, 0.22, 0.03, 0.015); // purge
      burst('lowpass', 400, 0.7, 0.08, 0.15, 0.02);
    },
    steamOff: () => burst('highpass', 2500, 0.6, 0.18, 0.08, 0, 0.005),
  };

  // ---------- Per-frame update ----------
  let rpm = 0; // grinder motor speed, 0..1
  let prev = {};
  let nextChirp = 0;
  let nextDrip = 0;
  let clock = 0;

  const update = (w, dt) => {
    if (ctx.state !== 'running') return;
    clock += dt;
    const now = ctx.currentTime;
    const stage = w.stage ?? 0;

    // Grinder: spins up quickly, coasts down slowly.
    rpm += (w.grinding ? 1 - rpm : -rpm) * (1 - Math.exp(-dt / (w.grinding ? 0.18 : 0.5)));
    to(motorA.frequency, 28 + rpm * 72, 0.02);
    to(motorB.frequency, 2 * (28 + rpm * 72), 0.02);
    to(motorG.gain, rpm ** 1.5 * 0.2, 0.02);
    to(whine.frequency, 60 + rpm * 1100, 0.02);
    to(whineG.gain, rpm ** 2 * 0.012, 0.02);
    const beans = w.grinding ? rpm : 0;
    to(burrG.gain, beans * rand(0.05, 0.08), 0.03);
    to(burrBp.frequency, rand(1800, 2600), 0.05);
    to(crunchG.gain, beans * 0.35, 0.03);
    crunchSrc.playbackRate.value = rand(0.8, 1.2);

    // Pump: soft pulsing pre-infusion, then a full strained buzz under pressure.
    const pumping = !!w.shotRunning && stage === 2;
    const loaded = pumping && !!w.flowing;
    const pulse = pumping && !loaded ? (Math.sin(clock * 2 * Math.PI * 1.3) > -0.2 ? 1 : 0.35) : 1;
    const easy = clamp01((w.channel ?? 0) * 2); // a channelling puck offers less resistance
    to(pumpG.gain, pumping ? (loaded ? 0.1 : 0.06) * pulse : 0, 0.04);
    to(pumpLp.frequency, loaded ? 420 + easy * 200 : 260, 0.1);
    to(rattleG.gain, pumping ? (loaded ? 0.22 : 0.12) * pulse : 0, 0.04);
    to(rattleBp.frequency, loaded ? 300 + easy * 150 : 220, 0.1);

    // Espresso into the cup.
    const flowing = !!w.flowing && stage === 2;
    const shot = w.shot ?? 0;
    const spurt = (w.channel ?? 0) > 0.15 && Math.sin(clock * 17) > 0.4;
    to(flowG.gain, flowing ? (0.02 + Math.min(0.025, shot * 0.04)) * rand(0.7, 1.3) * (spurt ? 2 : 1) : 0, 0.02);
    to(flowBp.frequency, 1100 + Math.min(1, shot) * 700, 0.2);
    if (flowing && now >= nextDrip) {
      // Drips while the first beads form and again as the stream thins out (blonding).
      const drippy = shot < 0.12 || (w.streamTone ?? 0) > 0.85;
      plip(drippy ? rand(0.04, 0.07) : rand(0.015, 0.03));
      if (spurt) burst('bandpass', rand(1500, 3000), 1, 0.04, 0.06);
      nextDrip = now + (drippy ? rand(0.08, 0.25) : rand(0.3, 0.9));
    }

    // Steam wand.
    const steaming = !!w.steaming && stage === 3;
    const deep = w.tip === 'deep';
    const temp = w.temp ?? 4;
    const settle = clamp01((temp - 20) / 50); // hot milk collapses bubbles more quietly
    to(hissG.gain, steaming ? (deep ? 0.05 : 0.11) : 0, 0.03);
    to(hissLp.frequency, deep ? 1800 : 12000, 0.08);
    to(roarG.gain, steaming ? (deep ? 0.5 : 0.15) * (1 - 0.45 * settle) : 0, 0.05);
    to(roarLp.frequency, deep ? 380 + settle * 200 : 500, 0.2);
    if (steaming && !deep && now >= nextChirp) {
      // Air being drawn in: short, paper-tearing chirps. Warm milk takes air less cleanly.
      chirpBp.frequency.setValueAtTime(rand(1300, 2700), now);
      chirpG.gain.cancelScheduledValues(now);
      chirpG.gain.setValueAtTime(0, now);
      chirpG.gain.linearRampToValueAtTime(rand(0.15, 0.28) * (temp > 38 ? 1.3 : 1), now + 0.008);
      chirpG.gain.setTargetAtTime(0, now + 0.01, rand(0.02, 0.045));
      nextChirp = now + rand(0.08, 0.22);
    } else if (!steaming || deep) {
      to(chirpG.gain, 0, 0.02);
    }
    const screech = steaming ? clamp01((temp - 63) / 22) : 0;
    to(screamG.gain, screech * 0.035, 0.1);
    to(scream.frequency, 1500 + Math.max(0, temp - 63) * 45, 0.2);

    // Milk pour.
    const e = w.engine?.st;
    const pouring = stage === 4 && e && e.f > 0.02 && e.gx != null;
    const f = pouring ? e.f : 0;
    const h = e?.h ?? 1;
    const fill = e?.fill ?? 0;
    to(pourG.gain, f * 0.32 * rand(0.85, 1.15), 0.03);
    to(pourLp.frequency, 500 + h * 700 + fill * 300, 0.1);
    to(pourRes.frequency, 320 + fill * 1300, 0.15);
    to(splashG.gain, f * h * 0.05, 0.05);

    // ---------- Transitions ----------
    if (prev.stage !== undefined) {
      if (stage === 0 && prev.grindSize != null && w.grindSize != null && w.grindSize !== prev.grindSize) sfx.dialClick();
      if (stage === 0 && prev.stage === 0 && prev.dose > 0 && !w.dose && !w.grinding) sfx.knock(); // "Dump it"
      if (stage === 1 && w.distributed && !prev.distributed) sfx.stir();
      if (stage === 1 && w.tampLocked && !prev.tampLocked) sfx.tamp();
      if (stage === 2 && prev.stage === 1) sfx.lockIn(0.35); // after it swings in
      if (stage === 2 && !!w.shotRunning !== !!prev.shotRunning) sfx.button();
      if (stage === 3 && !!w.steaming !== !!prev.steaming) {
        sfx.button();
        if (w.steaming) sfx.steamOn();
        else sfx.steamOff();
      }
      if (stage === 4 && prev.stage === 3) sfx.cupDown(0.75);
      if (stage === 0 && prev.stage >= 2) sfx.knock(0.3); // spent puck into the knock box
    }
    prev = {
      stage,
      grindSize: w.grindSize,
      dose: w.dose,
      distributed: !!w.distributed,
      tampLocked: !!w.tampLocked,
      shotRunning: !!w.shotRunning,
      steaming: !!w.steaming,
    };
  };

  return {
    ctx,
    update,
    setMuted(m) {
      to(master.gain, m ? 0 : 0.8, 0.05);
      if (m) ctx.suspend();
      else ctx.resume();
    },
    close: () => ctx.close(),
  };
}
