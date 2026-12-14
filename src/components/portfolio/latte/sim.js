// Latte art surface simulation, shared by the 3D scene (texture) and the game UI.

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Stable-fluids style grid: `d` is milk foam on the surface, `c` is crema tone.
// Incoming milk acts as a source that pushes the surface outward; moving the
// pitcher drags the surface along, which is what folds foam into hearts and rosettas.
export const N = 120;
const W = N + 2;
const SIZE = W * W;
export const CENTER = (N + 1) / 2;
export const RAD = N / 2 - 1;
export const IX = (i, j) => i + W * j;

export function makeSim(crema) {
  const ph = Math.random() * 6;
  const f = () => new Float32Array(SIZE);
  const s = {
    u: f(), v: f(), u0: f(), v0: f(), tx: f(), ty: f(),
    d: f(), d0: f(), c: f(), c0: f(), p: f(), div: f(),
    mask: new Uint8Array(SIZE),
  };
  for (let j = 0; j < W; j++) {
    for (let i = 0; i < W; i++) {
      const k = IX(i, j);
      const r = Math.hypot(i - CENTER, j - CENTER);
      s.mask[k] = r < RAD && i >= 1 && i <= N && j >= 1 && j <= N ? 1 : 0;
      const edge = Math.min(1, r / RAD);
      s.c[k] =
        crema -
        0.3 * edge ** 3 +
        0.05 * Math.sin(i * 0.21 + j * 0.08 + ph) * Math.sin(j * 0.17 - i * 0.05 + ph * 2) +
        0.035 * Math.sin(i * 0.47 - j * 0.33 + ph * 3) +
        (Math.random() - 0.5) * 0.015;
    }
  }
  return s;
}

function advect(s, dst, src, ux, uy) {
  const { mask } = s;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!mask[k]) {
        dst[k] = src[k];
        continue;
      }
      let x = i - ux[k];
      let y = j - uy[k];
      x = Math.max(0.5, Math.min(N + 0.5, x));
      y = Math.max(0.5, Math.min(N + 0.5, y));
      const i0 = x | 0;
      const j0 = y | 0;
      const sx = x - i0;
      const sy = y - j0;
      const a = IX(i0, j0);
      dst[k] =
        (1 - sx) * ((1 - sy) * src[a] + sy * src[a + W]) + sx * ((1 - sy) * src[a + 1] + sy * src[a + 1 + W]);
    }
  }
}

function project(s) {
  const { u, v, p, div, mask } = s;
  for (let k = 0; k < SIZE; k++) {
    p[k] = 0;
    div[k] = mask[k] ? -0.5 * (u[k + 1] - u[k - 1] + v[k + W] - v[k - W]) : 0;
  }
  // Walls: an outside neighbour mirrors the cell's own pressure (no flow through the cup).
  const pn = (k, n) => (mask[n] ? p[n] : p[k]);
  for (let it = 0; it < 16; it++) {
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const k = IX(i, j);
        if (mask[k]) p[k] = (div[k] + pn(k, k - 1) + pn(k, k + 1) + pn(k, k - W) + pn(k, k + W)) / 4;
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

export function step(s, P) {
  const { u, v, u0, v0, tx, ty, d, d0, c, c0, mask } = s;
  const pouring = P.f > 0;

  // The stream drags the surface along with the pitcher.
  if (pouring && (P.mvx || P.mvy)) {
    const R = 7;
    for (let j = Math.max(1, Math.floor(P.y - R)); j <= Math.min(N, Math.ceil(P.y + R)); j++) {
      for (let i = Math.max(1, Math.floor(P.x - R)); i <= Math.min(N, Math.ceil(P.x + R)); i++) {
        const fall = 1 - ((i - P.x) ** 2 + (j - P.y) ** 2) / (R * R);
        if (fall <= 0) continue;
        const k = IX(i, j);
        u[k] += P.mvx * 0.5 * fall * P.f;
        v[k] += P.mvy * 0.5 * fall * P.f;
      }
    }
  }

  u0.set(u);
  v0.set(v);
  advect(s, u, u0, u0, v0);
  advect(s, v, v0, u0, v0);
  for (let k = 0; k < SIZE; k++) {
    if (mask[k]) {
      u[k] *= 0.97;
      v[k] *= 0.97;
    } else {
      u[k] = 0;
      v[k] = 0;
    }
  }
  project(s);

  // Surface velocity = swirl + outward push from the incoming milk.
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      tx[k] = u[k];
      ty[k] = v[k];
      if (!pouring || !mask[k]) continue;
      const dx = i - P.x;
      const dy = j - P.y;
      const r = Math.hypot(dx, dy) + 1e-3;
      const wall = Math.max(0, 1 - (Math.hypot(i - CENTER, j - CENTER) / RAD) ** 6);
      const mag = ((2.2 * P.f) / (r + 3)) * wall;
      tx[k] += (dx / r) * mag;
      ty[k] += (dy / r) * mag;
    }
  }
  d0.set(d);
  advect(s, d, d0, tx, ty);
  c0.set(c);
  advect(s, c, c0, tx, ty);

  // Early on the milk dives under the crema (it just lightens it); once the cup is
  // fuller and the pitcher is close, white foam surfaces.
  if (pouring) {
    const R = 3;
    for (let j = Math.max(1, Math.floor(P.y - R)); j <= Math.min(N, Math.ceil(P.y + R)); j++) {
      for (let i = Math.max(1, Math.floor(P.x - R)); i <= Math.min(N, Math.ceil(P.x + R)); i++) {
        const k = IX(i, j);
        const fall = 1 - ((i - P.x) ** 2 + (j - P.y) ** 2) / (R * R);
        if (fall <= 0 || !mask[k]) continue;
        if (P.surface) d[k] = Math.max(d[k], P.strength * P.f * fall);
        else c[k] = Math.min(1, c[k] + 0.02 * P.f * fall);
      }
    }
  }
}

export function artScore(s) {
  let n = 0;
  let w = 0;
  let sx = 0;
  let sy = 0;
  for (let j = 1; j <= N; j++) {
    for (let i = 1; i <= N; i++) {
      const k = IX(i, j);
      if (!s.mask[k]) continue;
      n++;
      if (s.d[k] > 0.5) {
        w++;
        sx += i;
        sy += j;
      }
    }
  }
  if (!w) return 0;
  const frac = w / n;
  const off = Math.hypot(sx / w - CENTER, sy / w - CENTER) / RAD;
  return clamp01(clamp01(1 - Math.abs(frac - 0.3) / 0.3) * (1 - off * 1.5));
}


// Owns one cup's simulation, its pour state and a canvas that the 3D scene uses as a texture.
export function createPourEngine(crema, milkQ) {
  const sim = makeSim(crema);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(N, N);
  const px = img.data;
  const contrast = 0.75 + 0.25 * milkQ;
  const st = { down: false, f: 0, fill: 0, gx: null, gy: null, mvx: 0, mvy: 0, done: false };

  const paint = () => {
    const shade = 0.85 + 0.15 * Math.min(1, st.fill / 0.4);
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const k = IX(i, j);
        const o = ((j - 1) * N + (i - 1)) * 4;
        const cc = clamp01(sim.c[k]);
        const m = sim.mask[k] ? smoothstep(0.18, 0.55, sim.d[k]) * contrast : 0;
        px[o] = ((92 + 104 * cc) * (1 - m) + 250 * m) * shade;
        px[o + 1] = ((50 + 90 * cc) * (1 - m) + 244 * m) * shade;
        px[o + 2] = ((24 + 56 * cc) * (1 - m) + 232 * m) * shade;
        px[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  };
  paint();

  return {
    st,
    canvas,
    inCup: () => st.gx != null && Math.hypot(st.gx - CENTER, st.gy - CENTER) < RAD - 2,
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
    update(dt) {
      const inCup = this.inCup();
      st.f += ((st.down && inCup && !st.done ? 1 : 0) - st.f) * Math.min(1, dt * 10);
      if (st.f < 0.02) st.f = 0;
      if (!st.done) st.fill = Math.min(1, st.fill + (st.f * dt) / 6);
      if (st.fill >= 1) st.done = true;
      // The sim is tuned per 60 Hz step: take extra steps on slow frames (up to 4) so the
      // art forms the same way on slower devices. Pitcher motion is split across them.
      const n = Math.max(1, Math.min(4, Math.round(dt * 60)));
      for (let k = 0; k < n; k++) {
        step(sim, {
          f: inCup ? st.f : 0,
          x: st.gx,
          y: st.gy,
          mvx: st.mvx / n,
          mvy: st.mvy / n,
          surface: st.fill > 0.4,
          strength: 0.65 + 0.35 * milkQ,
        });
      }
      st.mvx = 0;
      st.mvy = 0;
      paint();
    },
    score: () => artScore(sim),
    // Top-down picture of the finished cup for the results screen.
    snapshot(size = 320) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      const mid = size / 2;
      g.fillStyle = '#fbf8f3';
      g.beginPath();
      g.arc(mid, mid, size * 0.48, 0, Math.PI * 2);
      g.fill();
      const r = size * 0.4;
      g.save();
      g.beginPath();
      g.arc(mid, mid, r, 0, Math.PI * 2);
      g.clip();
      const s = (r / RAD) * N;
      g.drawImage(canvas, mid - s / 2, mid - s / 2, s, s);
      const grad = g.createRadialGradient(mid, mid, r * 0.8, mid, mid, r);
      grad.addColorStop(0, 'rgba(40,20,10,0)');
      grad.addColorStop(1, 'rgba(40,20,10,0.35)');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      g.restore();
      return c.toDataURL('image/png');
    },
  };
}
