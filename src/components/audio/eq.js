// The site's one EQ channel strip, shared by the music panel and the full desk (MixerEq).
// Signal chain, built on the site-wide <audio> element:
//   <audio> → trim → HPF → low shelf → mid peak → high shelf → pan → channel fader → master → out
// Only same-origin files and local files can go through it; YouTube plays in its own iframe.

export const BAND = {
  hf: { freq: 8000, color: '#3b82f6', light: '#93c5fd' },
  mf: { color: '#22c55e', light: '#86efac' },
  lf: { freq: 100, color: '#ef4444', light: '#fca5a5' },
};
export const HPF_FREQ = 100;
export const EQ_RANGE = 15; // ± dB on each band

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const dbToGain = (db) => (db === -Infinity ? 0 : Math.pow(10, db / 20));
export const fmtDb = (db) => (db === -Infinity ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`);
export const fmtHz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 0 : 1)}k` : `${Math.round(f)}`);

// Fader law: position (0 bottom, 1 top) ↔ dB, matching the scale printed beside the slot.
export const FADER_SCALE = [
  [1, 10],
  [0.9, 5],
  [0.78, 0],
  [0.67, -5],
  [0.56, -10],
  [0.42, -20],
  [0.3, -30],
  [0.19, -40],
  [0.08, -60],
];
export const UNITY = 0.78;
export function faderDb(p) {
  if (p <= 0.004) return -Infinity;
  if (p < 0.08) return -60 - ((0.08 - p) / 0.08) * 30;
  for (let i = 0; i < FADER_SCALE.length - 1; i++) {
    const [p1, d1] = FADER_SCALE[i];
    const [p2, d2] = FADER_SCALE[i + 1];
    if (p <= p1 && p >= p2) return d2 + ((p - p2) / (p1 - p2)) * (d1 - d2);
  }
  return 10;
}

export const DEFAULT_EQ = {
  trim: 0,
  hpf: false,
  hf: 0,
  mf: 0,
  mfFreq: 1000,
  lf: 0,
  eqIn: true,
  pan: 0,
  mute: false,
  fader: UNITY,
  master: UNITY,
};

export function createEngine(audio) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const source = ctx.createMediaElementSource(audio);

  const trim = ctx.createGain();
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.Q.value = 0.707;
  hpf.frequency.value = 1;
  const lf = ctx.createBiquadFilter();
  lf.type = 'lowshelf';
  lf.frequency.value = BAND.lf.freq;
  const mf = ctx.createBiquadFilter();
  mf.type = 'peaking';
  mf.Q.value = 0.9;
  const hf = ctx.createBiquadFilter();
  hf.type = 'highshelf';
  hf.frequency.value = BAND.hf.freq;
  const pan = ctx.createStereoPanner();
  const channel = ctx.createGain();
  const master = ctx.createGain();

  // Channel meter and spectrum: post-EQ, pre-fader (like a channel's PFL).
  const chAnalyser = ctx.createAnalyser();
  chAnalyser.fftSize = 4096;
  chAnalyser.smoothingTimeConstant = 0.82;
  // Main meters: post master fader, one per side.
  const split = ctx.createChannelSplitter(2);
  const left = ctx.createAnalyser();
  const right = ctx.createAnalyser();
  left.fftSize = right.fftSize = 1024;

  source.connect(trim).connect(hpf).connect(lf).connect(mf).connect(hf).connect(pan).connect(channel).connect(master);
  master.connect(ctx.destination);
  hf.connect(chAnalyser);
  master.connect(split);
  split.connect(left, 0);
  split.connect(right, 1);

  return { ctx, audio, trim, hpf, lf, mf, hf, pan, channel, master, chAnalyser, left, right };
}

// Push control values into the graph, with a short glide so moves don't click.
export function applyEq(e, eq, immediate = false) {
  const at = e.ctx.currentTime;
  const set = (param, v) => (immediate ? param.setValueAtTime(v, at) : param.setTargetAtTime(v, at, 0.012));
  set(e.trim.gain, dbToGain(eq.trim));
  set(e.hpf.frequency, eq.hpf ? HPF_FREQ : 1);
  set(e.hf.gain, eq.eqIn ? eq.hf : 0);
  set(e.mf.gain, eq.eqIn ? eq.mf : 0);
  set(e.mf.frequency, eq.mfFreq);
  set(e.lf.gain, eq.eqIn ? eq.lf : 0);
  set(e.pan.pan, eq.pan);
  set(e.channel.gain, eq.mute ? 0 : dbToGain(faderDb(eq.fader)));
  set(e.master.gain, dbToGain(faderDb(eq.master)));
}
