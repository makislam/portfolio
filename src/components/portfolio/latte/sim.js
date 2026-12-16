// Latte art surface simulation, shared by the 3D scene (texture) and the game UI.
//
// The cup's surface is a 2D grid. `u, v` is the surface flow, `d` is how much microfoam sits
// on top (0 none, ~1 thick white) and `c` is the crema's tone (0 dark, 1 light tan).
//
// A pour has two phases, as in a real cup:
//   1. Mixing: from high up the stream dives under the crema. Nothing white shows; the crema
//      gets lighter and more even, and the cup fills.
//   2. Drawing: with the cup about half full and the spout close to the surface, foam
//      surfaces where the stream lands and pushes outward. New foam shoves older foam ahead
//      of it, so a side-to-side wiggle stacks into the leaves of a rosetta, and moving the
//      pitcher drags the surface with it, which pulls a heart or a stem into a point.
// Foam and crema are carried with MacCormack advection, which keeps the edges crisp.

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const N = 128;
const W = N + 2;
const SIZE = W * W;
export const CENTER = (N + 1) / 2;
export const RAD = N / 2 - 1;
export const IX = (i, j) => i + W * j;

// Tuning constants (kept together so they're easy to adjust).
export const K = {
  wigR: 4, cutR: 3, dragGain: 0.2, dragCut: 3, damp: 0.92,
  pushMix: 0.35, pushFoam: 4.2, sheet: 0.1, streamR: 0.9, streamRFlow: 0.9, streamRSurf: 0.4,
};

// Small seeded random, so the crema pattern of a cup is stable.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

// Smooth value noise in [-1, 1], summed over a few octaves.
function noiseField(size, rand, octaves = [[6, 0.55], [13, 0.3], [29, 0.15]]) {
  const out = new Float32Array(size * size);
  for (const [cells, amp] of octaves) {
    const g = new Float32Array((cells + 1) * (cells + 1)).map(() => rand() * 2 - 1);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells;
      const y0 = fy | 0;
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells;
        const x0 = fx | 0;
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * (cells + 1) + x0];
        const b = g[y0 * (cells + 1) + x0 + 1];
        const c = g[(y0 + 1) * (cells + 1) + x0];
        const d = g[(y0 + 1) * (cells + 1) + x0 + 1];
        out[y * size + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      }
    }
  }
  return out;
}

export function makeSim(crema, seed = (Math.random() * 1e9) | 0) {
  const f = () => new Float32Array(SIZE);
  const s = {
    u: f(), v: f(), u0: f(), v0: f(), tx: f(), ty: f(),
    d: f(), c: f(), a: f(), b: f(), p: f(), div: f(),
    mask: new Uint8Array(SIZE),
    seed,
  };
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const r = Math.hypot(i - CENTER, j - CENTER);
      s.mask[IX(i, j)] = r < RAD && i >= 1 && i <= N && j >= 1 && j <= N ? 1 : 0;
    }
  }
  setCrema(s, crema);
  return s;
}

// Fresh crema: tiger-striped, darker towards the cup wall.
export function setCrema(s, crema) {
  const rand = rng(s.seed);
  const n = noiseField(W, rand);
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = IX(i, j);
      const edge = Math.min(1, Math.hypot(i - CENTER, j - CENTER) / RAD);
      s.c[k] = crema - 0.28 * edge ** 3 + 0.09 * n[j * W + i];
    }
  }
}

// Semi-Lagrangian advection of `src` into `dst` along (ux, uy), scaled by `sgn`.
function advect(s, dst, src, ux, uy, sgn = 1) {
  const { mask } = s;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!mask[k]) {
        dst[k] = src[k];
        continue;
      }
      let x = i - sgn * ux[k];
      let y = j - sgn * uy[k];
      x = Math.max(0.5, Math.min(N + 0.5, x));
      y = Math.max(0.5, Math.min(N + 0.5, y));
      const i0 = x | 0;
      const j0 = y | 0;
      const sx = x - i0;
      const sy = y - j0;
      const a = IX(i0, j0);
      dst[k] = (1 - sx) * ((1 - sy) * src[a] + sy * src[a + W]) + sx * ((1 - sy) * src[a + 1] + sy * src[a + 1 + W]);
    }
  }
}

// MacCormack advection in place: a forward step, a backward step to measure the error, a
// correction, then a clamp to the values around the departure point so it can't overshoot.
function advectSharp(s, q, ux, uy) {
  const { a, b, mask } = s;
  advect(s, a, q, ux, uy, 1);
  advect(s, b, a, ux, uy, -1);
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!mask[k]) continue;
      let x = Math.max(0.5, Math.min(N + 0.5, i - ux[k]));
      let y = Math.max(0.5, Math.min(N + 0.5, j - uy[k]));
      const o = IX(x | 0, y | 0);
      const q0 = q[o];
      const q1 = q[o + 1];
      const q2 = q[o + W];
      const q3 = q[o + W + 1];
      const lo = Math.min(q0, q1, q2, q3);
      const hi = Math.max(q0, q1, q2, q3);
      const v = a[k] + 0.5 * (q[k] - b[k]);
      b[k] = v < lo ? lo : v > hi ? hi : v;
    }
  }
  for (let k = 0; k < SIZE; k++) if (mask[k]) q[k] = b[k];
}

function project(s) {
  const { u, v, p, div, mask } = s;
  for (let k = 0; k < SIZE; k++) {
    p[k] = 0;
    div[k] = mask[k] ? -0.5 * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]) : 0;
  }
  // Walls: an outside neighbour mirrors the cell's own pressure (no flow through the cup).
  const pn = (k, n) => (mask[n] ? p[n] : p[k]);
  for (let it = 0; it < 10; it++) {
    for (let j = 1; j <= N; j++) {
      let k = IX(1, j);
      for (let i = 1; i <= N; i++, k++) {
        if (!mask[k]) continue;
        const pk = p[k];
        p[k] =
          (div[k] + (mask[k - 1] ? p[k - 1] : pk) + (mask[k + 1] ? p[k + 1] : pk) + (mask[k - W] ? p[k - W] : pk) + (mask[k + W] ? p[k + W] : pk)) / 4;
      }
    }
  }
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!mask[k]) continue;
      u[k] -= 0.5 * (pn(k, k + 1) - pn(k, k - 1));
      v[k] -= 0.5 * (pn(k, k + W) - pn(k, k - W));
    }
  }
}

// How strongly foam surfaces for a given spout height (0 touching, 1 high), cup fill and
// amount of foam in the milk (0 flat milk, 0.5 latte microfoam, 1 stiff cappuccino foam).
export function surfacing(h, fill, foam) {
  const close = smoothstep(0.45, 0.15, h);
  const level = smoothstep(0.3, 0.55, fill);
  const body = smoothstep(0.03, 0.3, foam);
  return close * level * body;
}

// One 60 Hz step. P: x, y (grid), f flow 0-1, h spout height 0-1, mvx, mvy (pitcher motion
// in cells this step), fill 0-1, foam 0-1, silk 0-1 (how fine the microfoam is), and
// dirx, diry: the way the stream travels (from the spout towards the far side of the cup).
export function step(s, P) {
  const { u, v, u0, v0, tx, ty, d, c, mask } = s;
  const pouring = P.f > 0 && P.x != null;
  const surf = pouring ? surfacing(P.h, P.fill, P.foam) : 0;

  // The stream drags the surface with the pitcher. Close in it grabs a wide patch; a thin
  // stream from a little higher (the cut) grabs a narrow line and pulls hard.
  if (pouring && (P.mvx || P.mvy)) {
    const R = K.wigR + (K.cutR - K.wigR) * smoothstep(0.2, 0.5, P.h);
    const gain = (K.dragGain + K.dragCut * smoothstep(0.2, 0.5, P.h)) * P.f;
    for (let j = Math.max(1, Math.floor(P.y - R)); j <= Math.min(N, Math.ceil(P.y + R)); j++) {
      for (let i = Math.max(1, Math.floor(P.x - R)); i <= Math.min(N, Math.ceil(P.x + R)); i++) {
        const fall = 1 - ((i - P.x) ** 2 + (j - P.y) ** 2) / (R * R);
        if (fall <= 0) continue;
        const k = IX(i, j);
        u[k] += P.mvx * gain * fall;
        v[k] += P.mvy * gain * fall;
      }
    }
  }

  u0.set(u);
  v0.set(v);
  advect(s, u, u0, u0, v0);
  advect(s, v, v0, u0, v0);
  for (let k = 0; k < SIZE; k++) {
    if (mask[k]) {
      u[k] *= K.damp;
      v[k] *= K.damp;
    } else {
      u[k] = 0;
      v[k] = 0;
    }
  }
  project(s);

  // Surface velocity = swirl + the push of the incoming milk. The stream lands moving away
  // from the spout, so it pushes mostly forward: new foam shoves older foam ahead of it,
  // which is what stacks a rosetta's leaves. Milk diving from high up pushes gently.
  const push = pouring ? P.f * (K.pushMix + K.pushFoam * surf) * (0.8 + 0.4 * P.foam) : 0;
  const dirx = P.dirx ?? -1;
  const diry = P.diry ?? 0;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      tx[k] = u[k];
      ty[k] = v[k];
      if (!push || !mask[k]) continue;
      const dx = i - P.x;
      const dy = j - P.y;
      const r = Math.sqrt(dx * dx + dy * dy) + 1e-3;
      const q = ((i - CENTER) ** 2 + (j - CENTER) ** 2) / (RAD * RAD);
      const wall = Math.max(0, 1 - q * q * q * q);
      const cos = (dx * dirx + dy * diry) / r;
      const lobe = 0.45 + 0.55 * Math.max(0, cos);
      const mag = ((push * lobe) / (r + 3)) * 1.25 * wall;
      tx[k] += (dx / r) * mag;
      ty[k] += (dy / r) * mag;
      // A forward sheet near the stream.
      const near = Math.max(0, 1 - r / 8);
      tx[k] += dirx * push * K.sheet * near * wall;
      ty[k] += diry * push * K.sheet * near * wall;
    }
  }
  advectSharp(s, d, tx, ty);
  advectSharp(s, c, tx, ty);

  // Coarse, bubbly milk can't hold a sharp edge: let it spread and soften a little.
  const blur = 0.004 + 0.05 * (1 - P.silk);
  if (blur > 0.005) {
    const { a } = s;
    a.set(d);
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const k = IX(i, j);
        if (!mask[k]) continue;
        const nb = (mask[k - 1] ? a[k - 1] : a[k]) + (mask[k + 1] ? a[k + 1] : a[k]) + (mask[k - W] ? a[k - W] : a[k]) + (mask[k + W] ? a[k + W] : a[k]);
        d[k] = a[k] + blur * (nb - 4 * a[k]);
      }
    }
  }

  if (!pouring) return;
  // Milk mixing in below lightens the whole crema a little, most of all near the stream.
  const lift = 0.0011 * P.f * (1 - surf);
  if (lift) for (let k = 0; k < SIZE; k++) if (mask[k] && c[k] < 1) c[k] += lift;
  // Where the stream lands: surfacing foam, or milk diving under and lightening the crema.
  const Rs = K.streamR + K.streamRFlow * P.f + K.streamRSurf * surf;
  const Rm = 7;
  const R = Math.max(Rs, Rm);
  const white = (0.8 + 0.3 * P.foam) * P.f * surf;
  for (let j = Math.max(1, Math.floor(P.y - R)); j <= Math.min(N, Math.ceil(P.y + R)); j++) {
    for (let i = Math.max(1, Math.floor(P.x - R)); i <= Math.min(N, Math.ceil(P.x + R)); i++) {
      const k = IX(i, j);
      if (!mask[k]) continue;
      const r2 = (i - P.x) ** 2 + (j - P.y) ** 2;
      const fs = 1 - r2 / (Rs * Rs);
      const fm = 1 - r2 / (Rm * Rm);
      if (fs > 0 && white > 0) d[k] = Math.max(d[k], white * Math.min(1, fs * 1.6));
      if (fm > 0) {
        // Mixing: the crema thins and lightens. A high stream also punches through foam.
        c[k] = Math.min(1, c[k] + 0.004 * P.f * (1 - surf) * fm);
        if (P.h > 0.55) d[k] *= 1 - 0.05 * P.f * fm;
      }
    }
  }
}

// ---------- Judging the art ----------

// Scores the finished surface: how much white there is, how crisp, symmetric and centred it
// is, and whether it stayed off the rim. Also guesses what was poured.
export function judge(s) {
  const { d, mask } = s;
  let n = 0;
  let sw = 0;
  let sx = 0;
  let sy = 0;
  let mud = 0;
  let rim = 0;
  let rimN = 0;
  const w = new Float32Array(SIZE);
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!mask[k]) continue;
      const x = smoothstep(0.3, 0.55, d[k]);
      w[k] = x;
      n++;
      sw += x;
      sx += x * i;
      sy += x * j;
      mud += 4 * x * (1 - x);
      if (Math.hypot(i - CENTER, j - CENTER) > RAD * 0.9) {
        rim += x;
        rimN++;
      }
    }
  }
  const coverage = sw / n;
  if (coverage < 0.02) return { score: 0, pattern: 'No art', coverage, parts: {} };
  const cx = sx / sw;
  const cy = sy / sw;

  // Main axis of the white shape from its second moments.
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const x = w[IX(i, j)];
      if (!x) continue;
      xx += x * (i - cx) ** 2;
      yy += x * (j - cy) ** 2;
      xy += x * (i - cx) * (j - cy);
    }
  }
  const theta = 0.5 * Math.atan2(2 * xy, xx - yy);
  const tr = xx + yy;
  const det = Math.sqrt(Math.max(0, ((xx - yy) / 2) ** 2 + xy * xy));
  const elong = (tr / 2 + det) / Math.max(1e-6, tr / 2 - det);

  // Mirror symmetry (latte art is symmetric left to right), across whichever principal axis
  // fits best: a rosetta can be wider than it is long.
  // Judged on a softened copy, so the alternating leaves of a rosetta count as symmetric.
  const wb = new Float32Array(SIZE);
  const B = 3;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      let t = 0;
      let cnt = 0;
      for (let y = Math.max(1, j - B); y <= Math.min(N, j + B); y++) {
        for (let x = Math.max(1, i - B); x <= Math.min(N, i + B); x++) {
          t += w[IX(x, y)];
          cnt++;
        }
      }
      wb[IX(i, j)] = t / cnt;
    }
  }
  const mirror = (ang) => {
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    let diff = 0;
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const x = wb[IX(i, j)];
        const dx = i - cx;
        const dy = j - cy;
        const along = dx * ux + dy * uy;
        const rx = Math.round(cx + 2 * along * ux - dx);
        const ry = Math.round(cy + 2 * along * uy - dy);
        const m = rx >= 1 && rx <= N && ry >= 1 && ry <= N ? wb[IX(rx, ry)] : 0;
        diff += Math.abs(x - m);
      }
    }
    return clamp01(1 - diff / (2 * sw));
  };
  const sMain = mirror(theta);
  const sCross = mirror(theta + Math.PI / 2);
  const symmetry = Math.max(sMain, sCross);
  // Leaves are counted along the axis of symmetry.
  const axis = sCross > sMain ? theta + Math.PI / 2 : theta;
  const ax = Math.cos(axis);
  const ay = Math.sin(axis);

  // Count the leaves: white/brown changes along the main axis, and along lines either side of
  // it (a rosetta's stem runs down the middle, so its leaves show beside it).
  let layers = 0;
  for (const off of [-0.3, -0.18, 0, 0.18, 0.3]) {
    let count = 0;
    let inWhite = false;
    const ox = -ay * off * RAD;
    const oy = ax * off * RAD;
    for (let t = -RAD; t <= RAD; t += 0.5) {
      const i = Math.round(cx + ox + t * ax);
      const j = Math.round(cy + oy + t * ay);
      if (i < 1 || i > N || j < 1 || j > N || !mask[IX(i, j)]) continue;
      const x = w[IX(i, j)];
      if (!inWhite && x > 0.6) {
        inWhite = true;
        count++;
      } else if (inWhite && x < 0.3) inWhite = false;
    }
    layers = Math.max(layers, count);
  }

  // Crispness: how wide the blurry band around the white is, per unit of edge length, so
  // detailed art with lots of edges isn't penalised for having them.
  let edge = 0;
  for (let j = 1; j < N; j++) {
    for (let i = 1; i < N; i++) {
      const k = IX(i, j);
      if (!mask[k] || !mask[k + 1] || !mask[k + W]) continue;
      if ((w[k] > 0.5) !== (w[k + 1] > 0.5)) edge++;
      if ((w[k] > 0.5) !== (w[k + W] > 0.5)) edge++;
    }
  }
  const crisp = clamp01(1 - (mud / Math.max(1, edge) - 1.2) / 3);
  const amount = clamp01(1 - Math.abs(coverage - 0.32) / 0.28);
  const centred = clamp01(1 - (Math.hypot(cx - CENTER, cy - CENTER) / RAD) * 2.2);
  const clean = clamp01(1 - (rimN ? rim / rimN : 0) * 1.4);
  // A little credit for harder patterns: every extra leaf is harder to pour cleanly.
  const bonus = Math.min(0.12, 0.03 * Math.max(0, layers - 1)) * crisp;
  const score = clamp01(0.2 * amount + 0.2 * crisp + 0.32 * symmetry + 0.16 * centred + 0.12 * clean + bonus);

  let pattern = 'Blob';
  if (layers >= 4) pattern = 'Rosetta';
  else if (layers >= 2) pattern = 'Tulip';
  else if (elong < 1.25 && symmetry > 0.7) pattern = 'Monk’s head';
  else if (symmetry > 0.6) pattern = 'Heart';
  return { score, pattern, coverage, layers, parts: { amount, crisp, symmetry, centred, clean } };
}

export const artScore = (s) => judge(s).score;

// ---------- Painting the surface ----------

// Fixed per-cup detail at texture resolution: crema mottling and tiny bubbles.
export function makeDetail(res, seed) {
  const rand = rng(seed + 7);
  const mottle = noiseField(res, rand, [[9, 0.5], [21, 0.3], [47, 0.2]]);
  const bubbles = new Float32Array(res * res);
  for (let n = 0; n < res * res * 0.02; n++) bubbles[(rand() * res * res) | 0] = 0.4 + rand() * 0.6;
  return { mottle, bubbles };
}

const lerp = (a, b, t) => a + (b - a) * t;

// Paints the surface disc into an RGBA buffer (res x res). The disc fills the square.
// opts: silk 0-1, shade 0-1 (darker when the cup is only part full).
export function paintSurface(s, out, res, detail, opts) {
  const { d, c } = s;
  const { mottle, bubbles } = detail;
  const coarse = 1 - opts.silk;
  const shade = opts.shade ?? 1;
  const scale = (2 * RAD) / res;
  const x0 = CENTER - RAD;
  const half = res / 2;
  for (let py = 0; py < res; py++) {
    const gy = x0 + (py + 0.5) * scale;
    for (let px = 0; px < res; px++) {
      const o = (py * res + px) * 4;
      const rx = (px + 0.5 - half) / half;
      const ry = (py + 0.5 - half) / half;
      const rr = Math.sqrt(rx * rx + ry * ry);
      if (rr > 1) {
        // Outside the disc: the dark edge where the coffee meets the cup.
        out[o] = 70;
        out[o + 1] = 40;
        out[o + 2] = 22;
        out[o + 3] = 255;
        continue;
      }
      const gx = x0 + (px + 0.5) * scale;
      // Bilinear sample of foam and crema, plus the foam gradient for edges and relief.
      const i0 = gx | 0;
      const j0 = gy | 0;
      const fx = gx - i0;
      const fy = gy - j0;
      const k = IX(i0, j0);
      const d00 = d[k];
      const d10 = d[k + 1];
      const d01 = d[k + W];
      const d11 = d[k + W + 1];
      const dv = (d00 * (1 - fx) + d10 * fx) * (1 - fy) + (d01 * (1 - fx) + d11 * fx) * fy;
      const cv = (c[k] * (1 - fx) + c[k + 1] * fx) * (1 - fy) + (c[k + W] * (1 - fx) + c[k + W + 1] * fx) * fy;
      const ddx = (d10 - d00) * (1 - fy) + (d11 - d01) * fy;
      const ddy = (d01 - d00) * (1 - fx) + (d11 - d10) * fx;
      const grad = Math.sqrt(ddx * ddx + ddy * ddy);

      const m = mottle[py * res + px];
      const bub = bubbles[py * res + px];
      const white = smoothstep(0.33, 0.5, dv);
      const milky = smoothstep(0.04, 0.33, dv) * (1 - white);

      // Crema: dark espresso through reddish brown to golden tan, with tiger mottling.
      const t = clamp01(cv + 0.07 * m);
      let r;
      let g;
      let b;
      if (t < 0.5) {
        const q = t / 0.5;
        r = lerp(72, 166, q);
        g = lerp(36, 100, q);
        b = lerp(16, 54, q);
      } else {
        const q = (t - 0.5) / 0.5;
        r = lerp(166, 214, q);
        g = lerp(100, 156, q);
        b = lerp(54, 104, q);
      }
      // Crema bunches up against the foam: a darker line around every white shape.
      const outline = clamp01(grad * 3.2) * (1 - white);
      r *= 1 - 0.32 * outline;
      g *= 1 - 0.36 * outline;
      b *= 1 - 0.38 * outline;
      // Thin milk at the edge of the foam: a pale tan haze.
      r = lerp(r, 214, milky * 0.55);
      g = lerp(g, 178, milky * 0.55);
      b = lerp(b, 138, milky * 0.55);
      // Bubbles in coarse milk show as pale specks in the crema.
      if (bub && coarse > 0.15) {
        const sp = bub * coarse * 0.6 * (1 - white);
        r = lerp(r, 225, sp);
        g = lerp(g, 200, sp);
        b = lerp(b, 165, sp);
      }
      // Microfoam: warm white, a touch creamier where it's thin.
      const fr = lerp(236, 249, smoothstep(0.5, 0.9, dv));
      const fg = lerp(224, 243, smoothstep(0.5, 0.9, dv));
      const fb = lerp(204, 231, smoothstep(0.5, 0.9, dv));
      r = lerp(r, fr, white);
      g = lerp(g, fg, white);
      b = lerp(b, fb, white);
      if (bub && white > 0.5 && coarse > 0.2) {
        const sp = bub * coarse * 0.18;
        r *= 1 - sp;
        g *= 1 - sp;
        b *= 1 - sp;
      }

      // Relief: foam sits slightly proud of the crema. Light comes from the upper left.
      const lit = clamp01(0.5 + (-ddx * 0.7 - ddy * 0.7) * 2.2);
      let l = 0.94 + 0.12 * lit * (0.4 + 0.6 * white);
      // The surface curves down into the cup wall (meniscus): darker, then a bright lip.
      l *= 1 - 0.32 * smoothstep(0.82, 1, rr);
      const lip = smoothstep(0.955, 0.985, rr) * (1 - smoothstep(0.985, 1, rr));
      l *= shade;
      out[o] = Math.min(255, r * l + 60 * lip);
      out[o + 1] = Math.min(255, g * l + 55 * lip);
      out[o + 2] = Math.min(255, b * l + 50 * lip);
      out[o + 3] = 255;
    }
  }
}

// ---------- The pour engine used by the game ----------

export const TEX = 256;

// Owns one cup's simulation, its pour state and a canvas the 3D scene uses as a texture.
// milk: { silk 0-1, foam 0-1 } from steaming. Before pouring it can just show crema.
export function createPourEngine(crema, milk = { silk: 1, foam: 0.5 }) {
  const sim = makeSim(crema);
  const detail = makeDetail(TEX, sim.seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEX;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(TEX, TEX);
  // h: spout height 0 (touching) to 1 (high). auto: height follows the pour phase until the
  // player changes it. f: flow, eased.
  const st = {
    down: false, f: 0, fill: 0, h: 1, hTarget: 1, auto: true,
    gx: null, gy: null, mvx: 0, mvy: 0, done: false, dirty: true,
  };

  const paint = () => {
    paintSurface(sim, img.data, TEX, detail, { silk: milk.silk, shade: 0.8 + 0.2 * Math.min(1, st.fill / 0.5) });
    ctx.putImageData(img, 0, 0);
    st.dirty = false;
  };
  paint();

  return {
    st,
    canvas,
    milk,
    inCup: () => st.gx != null && Math.hypot(st.gx - CENTER, st.gy - CENTER) < RAD - 2,
    // Before the pour: the crema as the shot runs.
    setCrema(tone) {
      setCrema(sim, tone);
      paint();
    },
    move(gx, gy) {
      if (st.gx != null) {
        st.mvx += gx - st.gx;
        st.mvy += gy - st.gy;
      }
      st.gx = gx;
      st.gy = gy;
    },
    leave() {
      if (!st.down) st.gx = st.gy = null;
    },
    // Raise (+) or lower (-) the pitcher; switches off the automatic height.
    nudgeHeight(delta) {
      st.auto = false;
      st.hTarget = clamp01(st.hTarget + delta);
    },
    setAuto() {
      st.auto = true;
    },
    surfacing: () => surfacing(st.h, st.fill, milk.foam),
    update(dt) {
      const inCup = this.inCup();
      const pouring = st.down && inCup && !st.done;
      // Automatic height: high to mix, then close in once the cup is about half full.
      if (st.auto) st.hTarget = st.fill < 0.45 ? 0.95 : 0.12;
      st.h += (st.hTarget - st.h) * Math.min(1, dt * 6);
      // Flow ramps up as the pitcher tips; baristas pour faster when they come in close.
      const target = pouring ? 0.75 + 0.25 * (1 - st.h) : 0;
      st.f += (target - st.f) * Math.min(1, dt * 8);
      if (st.f < 0.02) st.f = 0;
      if (!st.done) st.fill = Math.min(1, st.fill + (st.f * dt) / 6.5);
      if (st.fill >= 1) st.done = true;
      // Tuned per 60 Hz step: take an extra step on slow frames, splitting the motion.
      const n = Math.max(1, Math.min(2, Math.round(dt * 60)));
      for (let k = 0; k < n; k++) {
        step(sim, {
          f: inCup ? st.f : 0,
          x: st.gx,
          y: st.gy,
          h: st.h,
          mvx: st.mvx / n,
          mvy: st.mvy / n,
          fill: st.fill,
          foam: milk.foam,
          silk: milk.silk,
        });
      }
      st.mvx = 0;
      st.mvy = 0;
      paint();
    },
    judge: () => judge(sim),
    score: () => judge(sim).score,
    // Top-down picture of the finished cup, in a white cup on a saucer.
    snapshot(size = 320, type = 'image/png', quality) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = size;
      const g = cv.getContext('2d');
      const mid = size / 2;
      const rim = g.createRadialGradient(mid - size * 0.08, mid - size * 0.1, size * 0.1, mid, mid, size * 0.48);
      rim.addColorStop(0, '#ffffff');
      rim.addColorStop(1, '#ece6dc');
      g.fillStyle = rim;
      g.beginPath();
      g.arc(mid, mid, size * 0.48, 0, Math.PI * 2);
      g.fill();
      const r = size * 0.41;
      g.save();
      g.beginPath();
      g.arc(mid, mid, r, 0, Math.PI * 2);
      g.clip();
      g.drawImage(canvas, mid - r, mid - r, 2 * r, 2 * r);
      g.restore();
      // Shadow of the rim on the coffee.
      g.strokeStyle = 'rgba(60, 40, 25, 0.18)';
      g.lineWidth = size * 0.01;
      g.beginPath();
      g.arc(mid, mid, r + size * 0.004, 0, Math.PI * 2);
      g.stroke();
      return cv.toDataURL(type, quality);
    },
  };
}
