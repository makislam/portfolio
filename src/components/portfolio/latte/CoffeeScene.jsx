// 3D home espresso bar: a Bambino Plus-style machine, an Opus 2-style grinder, a spring tamper, mat and
// knock box, a cup and a milk pitcher. The camera flies between stations as the game
// advances, and the latte art simulation is painted onto the cup's liquid surface.
// Everything is modelled in metres. Game state arrives through the mutable `world` ref.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
// Deep imports: the drei barrel pre-bundles to a huge file in dev (see FingerScene.tsx).
import { ContactShadows } from '@react-three/drei/core/ContactShadows.js';
import { Environment } from '@react-three/drei/core/Environment.js';
import { Lightformer } from '@react-three/drei/core/Lightformer.js';
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js';
import * as THREE from 'three';
import { N, RAD } from './sim';

const CUP_HALF = (N + 1) / 2;

const PI = Math.PI;
const ease = (lambda, dt) => 1 - Math.exp(-lambda * dt);
const dampV = (v, target, lambda, dt) => v.lerp(target, ease(lambda, dt));

// ---------- Layout ----------
const GRINDER = new THREE.Vector3(-0.3, 0, -0.15);
const GROUP_Y = 0.19; // group head centre
const BASKET_IN_GROUP = new THREE.Vector3(0, 0.161, -0.03);
const TRAY_TOP = 0.034;
const PF_AT_GRINDER_Y = 0.044; // portafilter resting on the grinder's base, under the spout
const TAMP_MAT = new THREE.Vector3(-0.17, 0, 0.1);
const SAUCER = new THREE.Vector3(0, 0, 0.17);
const WAND_TIP = new THREE.Vector3(0.128, 0.1, -0.005);
const PITCHER_REST = new THREE.Vector3(0.25, 0, 0.1);
const TAMPER_REST = new THREE.Vector3(-0.3, 0, 0.13);

// Camera [position, look-at] per stage: 0 grind, 1 tamp, 2 pull, 3 steam, 4 pour, 5 done.
const SHOTS = [
  [[-0.08, 0.3, 0.4], [-0.27, 0.12, -0.1]],
  [[-0.02, 0.26, 0.38], [-0.17, 0.05, 0.07]],
  [[0.16, 0.3, 0.32], [0, 0.1, -0.04]],
  [[0.38, 0.24, 0.32], [0.1, 0.1, -0.04]],
  [[-0.11, 0.3, 0.3], [0.015, 0.03, 0.16]], // from the front left, clear of the pitcher
  [[0.2, 0.24, 0.38], [0, 0.04, 0.17]],
].map(([p, t]) => [new THREE.Vector3(...p), new THREE.Vector3(...t)]);
const INTRO = [new THREE.Vector3(0.8, 0.55, 1.0), new THREE.Vector3(0, 0.12, -0.1)];

// ---------- Procedural textures ----------
function canvasTexture(size, draw, repeat = 1, h = size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h;
  draw(c.getContext('2d'), size, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}
const dataTexture = (t) => {
  t.colorSpace = THREE.NoColorSpace;
  return t;
};

// Grey speckled granite, like the counter in the photos.
const makeGranite = () =>
  canvasTexture(
    1024,
    (g, s) => {
      g.fillStyle = '#aeaca8';
      g.fillRect(0, 0, s, s);
      const cols = ['#1d1d1f', '#3a3a3d', '#6d6b68', '#8f8c87', '#ecebe7', '#fafaf8', '#a89f94', '#d8d5cf'];
      for (let n = 0; n < 60000; n++) {
        g.fillStyle = cols[(Math.random() * cols.length) | 0];
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = Math.random() < 0.05 ? 1.5 + Math.random() * 2.5 : 0.4 + Math.random() * 1.2;
        g.beginPath();
        g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.7), Math.random() * PI, 0, 2 * PI);
        g.fill();
      }
    },
    4,
  );

// White subway tile with grey grout for the backsplash.
const makeTile = () =>
  canvasTexture(512, (g, s) => {
    g.fillStyle = '#b9b5ae';
    g.fillRect(0, 0, s, s);
    const th = s / 8;
    const tw = s / 4;
    for (let row = 0; row < 8; row++) {
      const off = row % 2 ? tw / 2 : 0;
      for (let col = -1; col < 5; col++) {
        const x = col * tw + off;
        const y = row * th;
        const v = 236 + Math.random() * 10;
        const grad = g.createLinearGradient(x, y, x, y + th);
        grad.addColorStop(0, `rgb(${v},${v - 2},${v - 6})`);
        grad.addColorStop(1, `rgb(${v - 10},${v - 12},${v - 16})`);
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x + 2, y + 2, tw - 4, th - 4, 3);
        g.fill();
      }
    }
  }, 3);

// Drip tray grill: a pressed stainless plate with rows of short drain slots, a raised
// border and a window at the front left for the float indicator. Used as map and bump.
const makeGrill = () =>
  canvasTexture(
    1024,
    (g, w, h) => {
      g.fillStyle = '#9a9a9e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d6d7da';
      g.beginPath();
      g.roundRect(18, 18, w - 36, h - 36, 40);
      g.fill();
      g.fillStyle = '#16161a';
      const cols = 9;
      const rows = 11;
      const sw = 74;
      const sh = 16;
      const x0 = (w - (cols * sw + (cols - 1) * 22)) / 2;
      const y0 = (h - (rows * sh + (rows - 1) * 34)) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // Leave room for the float window in the front-left corner.
          if (r >= rows - 2 && c < 2) continue;
          g.beginPath();
          g.roundRect(x0 + c * (sw + 22), y0 + r * (sh + 34), sw, sh, sh / 2);
          g.fill();
        }
      }
      g.beginPath();
      g.roundRect(x0, y0 + (rows - 2) * (sh + 34), 2 * sw + 22, 2 * sh + 34, 14);
      g.fill();
    },
    1,
    780,
  );

// Fine streaks for brushed steel (roughness and bump).
const makeBrushed = (repeat) =>
  dataTexture(
    canvasTexture(
      512,
      (g, s) => {
        g.fillStyle = '#808080';
        g.fillRect(0, 0, s, s);
        for (let n = 0; n < 2600; n++) {
          const v = 100 + Math.random() * 60;
          g.strokeStyle = `rgba(${v},${v},${v},0.45)`;
          g.lineWidth = 0.4 + Math.random() * 1.2;
          const y = Math.random() * s;
          const x = Math.random() * s;
          g.beginPath();
          g.moveTo(x - s, y);
          g.lineTo(x + 60 + Math.random() * 300, y);
          g.stroke();
        }
      },
      repeat,
    ),
  );

// Soft speckle for moulded plastic and powder coat.
const makeGrain = (repeat) =>
  dataTexture(
    canvasTexture(
      256,
      (g, s) => {
        const img = g.createImageData(s, s);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = 118 + Math.random() * 20;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      },
      repeat,
    ),
  );

const makeSoftDot = () =>
  canvasTexture(64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

// Group head shower screen: polished disc with a fine hexagonal grid of holes.
const makeShowerScreen = () =>
  canvasTexture(512, (g, s) => {
    const grad = g.createRadialGradient(s * 0.4, s * 0.35, 10, s / 2, s / 2, s / 2);
    grad.addColorStop(0, '#f0f0f2');
    grad.addColorStop(1, '#9d9ea3');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#2a2a2e';
    const step = 15;
    for (let y = 0; y < s; y += step * 0.866) {
      const row = Math.round(y / (step * 0.866));
      for (let x = (row % 2) * (step / 2); x < s; x += step) {
        const d = Math.hypot(x - s / 2, y - s / 2);
        if (d > s * 0.4 || d < s * 0.07) continue;
        g.beginPath();
        g.arc(x, y, 2.6, 0, 2 * PI);
        g.fill();
      }
    }
    // Centre screw.
    g.fillStyle = '#7d7e83';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.05, 0, 2 * PI);
    g.fill();
    g.strokeStyle = '#3a3a3e';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(s / 2 - s * 0.03, s / 2);
    g.lineTo(s / 2 + s * 0.03, s / 2);
    g.stroke();
  });

// Opus grind ring: setting numbers 1-10 with half and micro ticks, wrapped round a cylinder.
// Setting n sits at DIAL_STEP * n radians from the ring's front (u = 0).
const DIAL_STEP = (28 * PI) / 180;
const makeDialRing = (ink, base) =>
  canvasTexture(
    2048,
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.fillStyle = ink;
      g.strokeStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 54px "Helvetica Neue", Arial, sans-serif';
      const px = (a) => (a / (2 * PI)) * w;
      for (let n = 1; n <= 10; n += 0.125) {
        const x = px(n * DIAL_STEP);
        const whole = Math.abs(n - Math.round(n)) < 1e-6;
        const half = Math.abs(n * 2 - Math.round(n * 2)) < 1e-6;
        g.lineWidth = whole ? 4 : 2.5;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x, h - (whole ? 34 : half ? 24 : 12));
        g.stroke();
        if (whole) g.fillText(String(n), x, h * 0.36);
      }
    },
    1,
    128,
  );

// Backlit button icons for the espresso machine's control panel. Returns a base map (white
// glyph on dark glass) and an emissive mask so the glyph glows.
function makeIcon(kind) {
  const draw = (glyphColour, bg) => (g, s) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = glyphColour;
    g.fillStyle = glyphColour;
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const cup = (cx, cy, k) => {
      g.beginPath();
      g.moveTo(cx - 20 * k, cy - 16 * k);
      g.lineTo(cx - 15 * k, cy + 16 * k);
      g.lineTo(cx + 15 * k, cy + 16 * k);
      g.lineTo(cx + 20 * k, cy - 16 * k);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(cx + 22 * k, cy - 2 * k, 8 * k, -PI / 2, PI / 2);
      g.stroke();
    };
    const c = s / 2;
    if (kind === 'cup1') cup(c - 4, c + 4, 1.2);
    else if (kind === 'cup2') {
      cup(c - 24, c + 6, 0.85);
      cup(c + 18, c + 6, 0.85);
    } else if (kind === 'steam') {
      for (const dx of [-22, 0, 22]) {
        g.beginPath();
        for (let y = -34; y <= 34; y += 2) {
          const x = c + dx + Math.sin((y / 34) * PI * 1.5) * 7;
          if (y === -34) g.moveTo(x, c + y);
          else g.lineTo(x, c + y);
        }
        g.stroke();
      }
    } else if (kind === 'temp') {
      g.beginPath();
      g.moveTo(c - 7, c + 14);
      g.lineTo(c - 7, c - 30);
      g.arc(c, c - 30, 7, PI, 0);
      g.lineTo(c + 7, c + 14);
      g.stroke();
      g.beginPath();
      g.arc(c, c + 24, 14, 0, 2 * PI);
      g.fill();
    } else if (kind === 'texture') {
      for (const [dx, dy, r] of [[-18, 14, 14], [16, 18, 10], [6, -16, 16], [-20, -24, 7]]) {
        g.beginPath();
        g.arc(c + dx, c + dy, r, 0, 2 * PI);
        g.stroke();
      }
    }
  };
  return {
    map: canvasTexture(128, draw('#e9e9ec', '#202024')),
    emissive: canvasTexture(128, draw('#ffffff', '#000000')),
  };
}

// ---------- Materials ----------
const OPUS_SHELL = '#ebe8e2'; // the white Opus; '#222224' for the matte black one
function useMaterials() {
  return useMemo(() => {
    const brushedFine = makeBrushed(1);
    const brushedWorld = makeBrushed(5); // for extruded parts, whose UVs are in metres
    const grain = makeGrain(3);
    const steelOpts = (map) => ({
      color: '#dcdde0',
      metalness: 1,
      roughness: 0.26,
      roughnessMap: map,
      bumpMap: map,
      bumpScale: 0.15,
      anisotropy: 0.6,
    });
    return {
      steel: new THREE.MeshPhysicalMaterial(steelOpts(brushedFine)),
      steelBody: new THREE.MeshPhysicalMaterial(steelOpts(brushedWorld)),
      steelPolished: new THREE.MeshStandardMaterial({ color: '#e4e5e8', metalness: 1, roughness: 0.08 }),
      steelDark: new THREE.MeshStandardMaterial({ color: '#8d8e93', metalness: 1, roughness: 0.4 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#f2f2f4', metalness: 1, roughness: 0.03 }),
      blackMatte: new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.7, bumpMap: grain, bumpScale: 0.3 }),
      blackPlastic: new THREE.MeshPhysicalMaterial({
        color: '#18181a',
        roughness: 0.42,
        clearcoat: 0.25,
        clearcoatRoughness: 0.4,
        bumpMap: grain,
        bumpScale: 0.15,
      }),
      anodized: new THREE.MeshStandardMaterial({ color: '#1c1c1f', metalness: 0.75, roughness: 0.38 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#0c0c0e', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.95, bumpMap: grain, bumpScale: 0.6 }),
      opusShell: new THREE.MeshPhysicalMaterial({
        color: OPUS_SHELL,
        roughness: 0.62,
        sheen: 0.3,
        sheenRoughness: 0.8,
        bumpMap: grain,
        bumpScale: 0.25,
      }),
      smoke: new THREE.MeshPhysicalMaterial({
        color: '#8a827a',
        roughness: 0.05,
        transmission: 0.95,
        thickness: 0.003,
        ior: 1.49,
        transparent: true,
        side: THREE.DoubleSide,
      }),
      bean: new THREE.MeshPhysicalMaterial({ color: '#3d2416', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.5 }),
      ceramic: new THREE.MeshPhysicalMaterial({ color: '#fbfaf7', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
      grounds: new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: 1, bumpMap: grain, bumpScale: 1 }),
      puck: new THREE.MeshStandardMaterial({ color: '#2e1c12', roughness: 0.9, bumpMap: grain, bumpScale: 0.4 }),
      espresso: new THREE.MeshPhysicalMaterial({ color: '#5b3016', roughness: 0.2, clearcoat: 0.6, transparent: true, opacity: 0.92 }),
      milk: new THREE.MeshPhysicalMaterial({ color: '#fbf7ef', roughness: 0.35, clearcoat: 0.3 }),
    };
  }, []);
}

// ---------- Geometry helpers ----------
const lathe = (pts, seg = 64) =>
  new THREE.LatheGeometry(
    pts
      // Drop repeated points (arcs often start where the previous segment ended).
      .filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-7)
      .map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  );

// Arc points for lathe profiles: quarter round from (x0, y0) of radius r, etc.
const arcPts = (cx, cy, r, a0, a1, n = 8) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

// Extruded geometry comes with flat normals; average them by position so bevels and rounded
// corners shade smoothly (the UVs, needed for brushing, stay intact).
function smoothNormals(geo) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const key = (i) => `${Math.round(pos.getX(i) * 2e4)}|${Math.round(pos.getY(i) * 2e4)}|${Math.round(pos.getZ(i) * 2e4)}`;
  const acc = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += nor.getX(i);
    a[1] += nor.getY(i);
    a[2] += nor.getZ(i);
    acc.set(k, a);
  }
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = acc.get(key(i));
    const l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(i, x / l, y / l, z / l);
  }
  return geo;
}

// A plan-view outline (drawn in x and -z) extruded up from y0 to y1 with rounded edges.
function extrudeUp(shape, y0, y1, bevel = 0.003, curveSegments = 16) {
  const b = Math.min(bevel, (y1 - y0) / 2 - 1e-4);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: y1 - y0 - 2 * b,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 10,
    curveSegments,
  });
  g.rotateX(-PI / 2);
  g.translate(0, y0 + b, 0);
  return smoothNormals(g);
}

// Rounded rectangle in plan: x from x0 to x1, z from z0 (back) to z1 (front), with separate
// corner radii at the back and front.
function planRect(x0, x1, z0, z1, rBack, rFront = rBack) {
  const s0 = -z1;
  const s1 = -z0;
  const sh = new THREE.Shape();
  sh.moveTo(x0 + rFront, s0);
  sh.lineTo(x1 - rFront, s0);
  sh.absarc(x1 - rFront, s0 + rFront, rFront, -PI / 2, 0, false);
  sh.lineTo(x1, s1 - rBack);
  sh.absarc(x1 - rBack, s1 - rBack, rBack, 0, PI / 2, false);
  sh.lineTo(x0 + rBack, s1);
  sh.absarc(x0 + rBack, s1 - rBack, rBack, PI / 2, PI, false);
  sh.lineTo(x0, s0 + rFront);
  sh.absarc(x0 + rFront, s0 + rFront, rFront, PI, 1.5 * PI, false);
  return sh;
}

// Meshes inside should not block pointer rays meant for the cup surface.
function NoRay({ children, ...props }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.traverse((o) => {
      o.raycast = () => null;
    });
  }, []);
  return (
    <group ref={ref} {...props}>
      {children}
    </group>
  );
}

// ---------- Room ----------
function Room() {
  const granite = useMemo(makeGranite, []);
  const tile = useMemo(() => {
    const t = makeTile();
    t.repeat.set(1.8 / 0.6, 1 / 0.6);
    return t;
  }, []);
  return (
    <group>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[1.8, 0.04, 0.8]} />
        <meshPhysicalMaterial map={granite} roughness={0.28} clearcoat={0.4} clearcoatRoughness={0.25} />
      </mesh>
      <mesh position={[0, 0.5, -0.4]}>
        <planeGeometry args={[1.8, 1]} />
        <meshStandardMaterial map={tile} roughness={0.35} />
      </mesh>
    </group>
  );
}

// ---------- Compact espresso machine (Bambino Plus style) ----------
// Brushed stainless box on a black plinth, a rounded group-head nose with a black collar and
// perforated shower screen, a glass control strip with five backlit buttons, a slotted drip
// tray with float indicator and pitcher temperature sensor, a ball-jointed single-hole steam
// wand and a clear water tank at the back.
const BUTTONS = ['cup1', 'cup2', 'steam', 'temp', 'texture'];
const WAND_PATH = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.08, 0.256, -0.074),
  new THREE.Vector3(0.095, 0.25, -0.054),
  new THREE.Vector3(0.114, 0.232, -0.034),
  new THREE.Vector3(0.124, 0.18, -0.016),
  new THREE.Vector3(0.127, 0.13, -0.008),
  WAND_TIP,
]);

function BambinoPlus({ m, world }) {
  const geo = useMemo(() => {
    const nose = new THREE.Shape();
    nose.moveTo(-0.05, 0.09);
    nose.lineTo(-0.05, 0.03);
    nose.absarc(0, 0.03, 0.05, PI, 2 * PI, false);
    nose.lineTo(0.05, 0.09);
    nose.closePath();
    const tangent = WAND_PATH.getTangent(1);
    return {
      plinth: extrudeUp(planRect(-0.094, 0.094, -0.3, -0.085, 0.018, 0.016), 0, 0.013, 0.003),
      body: extrudeUp(planRect(-0.0975, 0.0975, -0.305, -0.08, 0.02, 0.018), 0.012, 0.31, 0.0045),
      nose: extrudeUp(nose, 0.199, 0.262, 0.007, 32),
      tray: extrudeUp(planRect(-0.0975, 0.0975, -0.11, 0.062, 0.004, 0.024), 0, TRAY_TOP - 0.0008, 0.0035),
      collar: lathe(
        [
          [0.0335, 0.2],
          [0.0335, 0.184],
          [0.0345, 0.1785],
          [0.0372, 0.1765],
          [0.0418, 0.1765],
          [0.0444, 0.1785],
          [0.0452, 0.184],
          [0.0452, 0.2],
        ],
        64,
      ),
      wand: new THREE.TubeGeometry(WAND_PATH, 64, 0.0042, 16),
      tipPos: WAND_TIP.clone().addScaledVector(tangent, -0.007),
      tipQuat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent),
    };
  }, []);
  const grill = useMemo(makeGrill, []);
  const screen = useMemo(makeShowerScreen, []);
  const icons = useMemo(
    () =>
      BUTTONS.map((k) => {
        const t = makeIcon(k);
        return new THREE.MeshStandardMaterial({
          map: t.map,
          emissiveMap: t.emissive,
          emissive: '#ffffff',
          emissiveIntensity: 0.6,
          roughness: 0.2,
          metalness: 0.1,
        });
      }),
    [],
  );
  const ledOn = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 1.6 }), []);
  const ledOff = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a3a3c', roughness: 0.3 }), []);
  useFrame(({ clock }) => {
    const w = world.current;
    const pulse = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 5);
    icons.forEach((mat, i) => {
      const active = (i === 1 && w.shotRunning) || (i === 2 && w.steaming);
      const busy = w.shotRunning || w.steaming;
      // The running function pulses; the rest dim while the machine is busy.
      mat.emissiveIntensity = active ? 0.8 + 1.4 * pulse : busy ? 0.18 : 0.6;
    });
  });
  const buttonX = (i) => -0.05 + i * 0.025;
  return (
    <NoRay>
      <mesh geometry={geo.plinth} material={m.blackPlastic} />
      <mesh geometry={geo.body} material={m.steelBody} />
      {/* Group head: nose, collar, gasket and shower screen */}
      <mesh geometry={geo.nose} material={m.steelBody} />
      <group position={[0, 0, -0.03]}>
        <mesh geometry={geo.collar} material={m.blackPlastic} />
        <mesh position={[0, 0.1786, 0]} rotation-x={PI / 2} material={m.rubber}>
          <ringGeometry args={[0.0262, 0.0336, 48]} />
        </mesh>
        <mesh position={[0, 0.1815, 0]} rotation-x={PI / 2}>
          <circleGeometry args={[0.0262, 48]} />
          <meshStandardMaterial map={screen} metalness={1} roughness={0.22} />
        </mesh>
      </group>
      {/* Control strip */}
      <RoundedBox args={[0.135, 0.03, 0.004]} radius={0.0018} smoothness={3} position={[0, 0.287, -0.0785]} material={m.glass} />
      {BUTTONS.map((k, i) => (
        <group key={k} position={[buttonX(i), 0.289, -0.0765]}>
          <mesh material={m.chrome}>
            <torusGeometry args={[0.0081, 0.0008, 10, 40]} />
          </mesh>
          <mesh position={[0, 0, 0.0003]} material={icons[i]}>
            <circleGeometry args={[0.0076, 40]} />
          </mesh>
        </group>
      ))}
      {/* Milk temperature and texture levels: three LEDs under each */}
      {[3, 4].map((i) =>
        [-1, 0, 1].map((k) => (
          <mesh key={`${i}${k}`} position={[buttonX(i) + k * 0.0042, 0.2765, -0.0763]} material={k <= 0 ? ledOn : ledOff}>
            <circleGeometry args={[0.00105, 16]} />
          </mesh>
        )),
      )}
      {/* Drip tray, grill, float indicator and pitcher temperature sensor */}
      <mesh geometry={geo.tray} material={m.steelBody} />
      <mesh position={[0, TRAY_TOP - 0.0004, -0.011]} rotation-x={-PI / 2}>
        <planeGeometry args={[0.181, 0.138]} />
        <meshStandardMaterial map={grill} bumpMap={grill} bumpScale={-1.5} metalness={1} roughness={0.28} />
      </mesh>
      <RoundedBox args={[0.022, 0.003, 0.009]} radius={0.0012} smoothness={2} position={[-0.0594, TRAY_TOP - 0.0012, 0.029]}>
        <meshStandardMaterial color="#d4381f" roughness={0.45} />
      </RoundedBox>
      <group position={[0.06, TRAY_TOP - 0.0002, 0.032]}>
        <mesh position={[0, 0.0004, 0]} material={m.blackPlastic}>
          <cylinderGeometry args={[0.0095, 0.0095, 0.0016, 40]} />
        </mesh>
        <mesh position={[0, 0.0009, 0]} material={m.steelPolished}>
          <cylinderGeometry args={[0.0068, 0.0068, 0.0016, 40]} />
        </mesh>
      </group>
      {/* Steam wand: escutcheon, ball joint, tube and tip */}
      <mesh position={[0.08, 0.256, -0.0785]} rotation-x={PI / 2} material={m.blackPlastic}>
        <cylinderGeometry args={[0.0125, 0.0125, 0.004, 40]} />
      </mesh>
      <mesh position={[0.08, 0.256, -0.0745]} material={m.chrome}>
        <sphereGeometry args={[0.0088, 32, 16]} />
      </mesh>
      <mesh geometry={geo.wand} material={m.steelPolished} />
      <mesh position={geo.tipPos} quaternion={geo.tipQuat} material={m.steelPolished}>
        <cylinderGeometry args={[0.0049, 0.0054, 0.014, 24]} />
      </mesh>
      {/* Water tank at the back: clear shell, water, black lid */}
      <RoundedBox args={[0.172, 0.27, 0.032]} radius={0.006} smoothness={3} position={[0, 0.147, -0.322]}>
        <meshPhysicalMaterial color="#e6eef0" roughness={0.04} transmission={0.92} thickness={0.004} ior={1.5} transparent />
      </RoundedBox>
      <RoundedBox args={[0.162, 0.17, 0.024]} radius={0.004} smoothness={2} position={[0, 0.1, -0.322]}>
        <meshPhysicalMaterial color="#cfe2ea" roughness={0.02} transmission={0.75} thickness={0.02} ior={1.33} transparent />
      </RoundedBox>
      <RoundedBox args={[0.176, 0.012, 0.036]} radius={0.004} smoothness={3} position={[0, 0.288, -0.322]} material={m.blackPlastic} />
    </NoRay>
  );
}

// ---------- Conical burr grinder (Opus 2 style) ----------
// Round column with a front alcove under a short spout, a numbered grind ring that turns
// with the setting, a front timer knob, and a smoked hopper full of beans with its lid.
const OPUS_R = 0.063;
const OPUS_CZ = -0.03; // column centre, relative to GRINDER

function opusLowerShape() {
  const sc = -OPUS_CZ;
  const wN = 0.044;
  const sb = 0.012;
  const sF = sc - Math.sqrt(OPUS_R ** 2 - wN ** 2);
  const d = 0.005;
  const rc = 0.01;
  const t1 = Math.atan2(sF - sc, wN) + d / OPUS_R;
  const t2 = Math.atan2(sF - sc, -wN) + 2 * PI - d / OPUS_R;
  const sh = new THREE.Shape();
  sh.moveTo(wN, sF + d);
  sh.quadraticCurveTo(wN, sF, OPUS_R * Math.cos(t1), sc + OPUS_R * Math.sin(t1));
  sh.absarc(0, sc, OPUS_R, t1, t2, false);
  sh.quadraticCurveTo(-wN, sF, -wN, sF + d);
  sh.lineTo(-wN, sb - rc);
  sh.quadraticCurveTo(-wN, sb, -wN + rc, sb);
  sh.lineTo(wN - rc, sb);
  sh.quadraticCurveTo(wN, sb, wN, sb - rc);
  sh.closePath();
  return sh;
}

const BEANS = 170;
function Opus({ m, world }) {
  const ref = useRef();
  const ring = useRef();
  const knob = useRef();
  const led = useRef();
  const beans = useRef();
  const geo = useMemo(
    () => ({
      base: extrudeUp(planRect(-0.066, 0.066, -0.1, 0.105, 0.045, 0.03), 0, 0.014, 0.004),
      lower: extrudeUp(opusLowerShape(), 0.012, 0.115, 0.003, 28),
      upper: lathe(
        [
          [0, 0.113],
          [0.0612, 0.113],
          [0.0628, 0.1142],
          [OPUS_R, 0.116],
          [OPUS_R, 0.2465],
          [0.0618, 0.248],
          [0, 0.248],
        ],
        96,
      ),
      spout: extrudeUp(planRect(-0.018, 0.018, -0.01, 0.064, 0.004, 0.014), 0.099, 0.117, 0.0045),
      knob: lathe(
        [
          [0, 0],
          [0.0168, 0],
          [0.0168, 0.0075],
          ...arcPts(0.0138, 0.0075, 0.003, 0, PI / 2, 4),
          [0, 0.0105],
        ],
        48,
      ),
      hopper: lathe(
        [
          [0.057, 0.272],
          [0.0585, 0.272],
          [0.0585, 0.276],
          [0.056, 0.328],
          [0.0555, 0.33],
          [0.0545, 0.33],
          [0.0545, 0.328],
          [0.057, 0.276],
          [0.057, 0.272],
        ],
        96,
      ),
      lid: lathe(
        [
          [0, 0.332],
          [0.0563, 0.332],
          [0.0563, 0.3285],
          [0.0582, 0.3285],
          [0.0582, 0.3345],
          ...arcPts(0.0562, 0.3345, 0.002, 0, PI / 2, 4),
          [0, 0.3365],
        ],
        96,
      ),
    }),
    [],
  );
  const ringMats = useMemo(() => {
    const tex = makeDialRing('#2a2a2c', '#e3dfd7');
    return [new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55, sheen: 0.3 }), m.opusShell, m.opusShell];
  }, [m]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    for (let i = 0; i < BEANS; i++) {
      const a = Math.random() * 2 * PI;
      const r = Math.sqrt(Math.random()) * 0.05;
      // Heap: deeper in the middle, sloping down to the walls.
      const top = 0.3 - (r / 0.05) * 0.012;
      o.position.set(Math.cos(a) * r, 0.2765 + Math.random() * (top - 0.2765), OPUS_CZ + Math.sin(a) * r);
      o.rotation.set(Math.random() * PI, Math.random() * PI, Math.random() * PI);
      const k = 0.85 + Math.random() * 0.3;
      o.scale.set(0.0048 * k, 0.0032 * k, 0.0037 * k);
      o.updateMatrix();
      beans.current.setMatrixAt(i, o.matrix);
    }
    beans.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(({ clock }, dt) => {
    const w = world.current;
    const g = w.grinding;
    ref.current.position.x = GRINDER.x + (g ? Math.sin(clock.elapsedTime * 90) * 0.0005 : 0);
    // Turn the ring so the current setting lines up with the marker at the front.
    const target = -(w.grindSize ?? 5) * DIAL_STEP;
    ring.current.rotation.y = THREE.MathUtils.damp(ring.current.rotation.y, target, 8, dt);
    knob.current.rotation.z = THREE.MathUtils.damp(knob.current.rotation.z, g ? -1.4 : 0, g ? 2 : 6, dt);
    led.current.emissiveIntensity = THREE.MathUtils.damp(led.current.emissiveIntensity, g ? 3 : 0.4, 10, dt);
  });
  return (
    <NoRay>
      <group ref={ref} position={GRINDER}>
        <mesh geometry={geo.base} material={m.opusShell} />
        {/* Rubber rest under the spout */}
        <mesh position={[0, 0.0142, 0.05]} rotation-x={-PI / 2} material={m.rubber}>
          <circleGeometry args={[0.036, 48]} />
        </mesh>
        <mesh geometry={geo.lower} material={m.opusShell} />
        <mesh geometry={geo.upper} position={[0, 0, OPUS_CZ]} material={m.opusShell} />
        {/* Spout and its outlet */}
        <mesh geometry={geo.spout} material={m.opusShell} />
        <mesh position={[0, 0.0988, 0.048]} rotation-x={PI / 2} scale={[1, 1.4, 1]} material={m.blackMatte}>
          <circleGeometry args={[0.0075, 32]} />
        </mesh>
        {/* Timer knob and status light */}
        <group ref={knob} position={[0, 0.183, OPUS_CZ + OPUS_R - 0.0025]}>
          <mesh geometry={geo.knob} rotation-x={PI / 2} material={m.opusShell} />
          <mesh position={[0, 0.0095, 0.0106]} material={m.blackMatte}>
            <boxGeometry args={[0.0018, 0.008, 0.0006]} />
          </mesh>
        </group>
        <mesh position={[0, 0.2105, OPUS_CZ + OPUS_R + 0.0002]}>
          <circleGeometry args={[0.0011, 16]} />
          <meshStandardMaterial ref={led} color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} />
        </mesh>
        <group position={[0, 0, OPUS_CZ]}>
          {/* Grind ring between two shadow gaps, and the setting marker */}
          {[0.2475, 0.2725].map((y) => (
            <mesh key={y} position={[0, y, 0]} material={m.blackMatte}>
              <cylinderGeometry args={[0.0625, 0.0625, 0.0012, 96]} />
            </mesh>
          ))}
          <mesh ref={ring} position={[0, 0.26, 0]} material={ringMats}>
            <cylinderGeometry args={[0.0645, 0.0645, 0.023, 128]} />
          </mesh>
          <mesh position={[0, 0.2425, OPUS_R + 0.0002]} rotation-z={PI / 2} material={m.blackMatte}>
            <circleGeometry args={[0.0026, 3]} />
          </mesh>
          {/* Hopper floor, burr carrier, beans, smoked hopper and lid */}
          <mesh position={[0, 0.2735, 0]} rotation-x={-PI / 2} material={m.blackMatte}>
            <circleGeometry args={[0.057, 64]} />
          </mesh>
          <mesh position={[0, 0.279, 0]} material={m.steelDark}>
            <coneGeometry args={[0.013, 0.011, 32]} />
          </mesh>
        </group>
        <instancedMesh ref={beans} args={[undefined, undefined, BEANS]} material={m.bean}>
          <sphereGeometry args={[1, 12, 8]} />
        </instancedMesh>
        <group position={[0, 0, OPUS_CZ]}>
          <mesh geometry={geo.hopper} material={m.smoke} />
          <mesh geometry={geo.lid} material={m.smoke} />
        </group>
      </group>
    </NoRay>
  );
}

// ---------- 54 mm portafilter (with grounds) ----------
const BASKET_R = 0.0271;
function Portafilter({ m, world }) {
  const ref = useRef();
  const fill = useRef();
  const mound = useRef();
  const puck = useRef();
  const target = useMemo(() => new THREE.Vector3(), []);
  const geo = useMemo(
    () => ({
      body: lathe(
        [
          [0, -0.016],
          [0.019, -0.016],
          ...arcPts(0.019, -0.008, 0.008, -PI / 2, -PI / 5, 4),
          [0.031, -0.004],
          [0.033, 0.003],
          [0.033, 0.0115],
          [0.0318, 0.0128],
          [0.0318, 0.0138],
          ...arcPts(0.0305, 0.0138, 0.0013, 0, PI, 5),
          [BASKET_R + 0.0004, 0.0138],
          [BASKET_R, 0.012],
          [BASKET_R - 0.0004, 0.002],
          [BASKET_R - 0.0024, 0],
          [0, 0],
        ],
        64,
      ),
      handle: lathe(
        [
          [0, 0],
          [0.0085, 0],
          [0.0102, 0.008],
          [0.0112, 0.03],
          [0.0122, 0.062],
          [0.0124, 0.082],
          [0.0112, 0.096],
          ...arcPts(0.006, 0.096, 0.0052, 0, PI / 2, 5),
          [0, 0.1012],
        ],
        40,
      ),
    }),
    [],
  );
  useFrame((_, dt) => {
    const w = world.current;
    const s = w.stage;
    if (s === 0) target.set(GRINDER.x, PF_AT_GRINDER_Y, GRINDER.z + 0.05);
    else if (s === 1) target.set(TAMP_MAT.x, 0.042, TAMP_MAT.z - 0.02);
    else target.copy(BASKET_IN_GROUP);
    // Rise before swinging in so it never cuts through the machine.
    dampV(ref.current.position, target, 5, dt);
    const locked = s >= 2 && ref.current.position.distanceTo(BASKET_IN_GROUP) < 0.01;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, s >= 2 && !locked ? -0.5 : 0, 6, dt);
    const dose = Math.min(1.3, (w.dose || 0) / 18);
    const base = w.tamped ? 0.0125 : 0.0095 * Math.min(1, dose);
    fill.current.visible = base > 0.0002;
    fill.current.scale.y = Math.max(0.0002, base);
    fill.current.position.y = fill.current.scale.y / 2;
    mound.current.visible = !w.tamped && dose > 0.01;
    mound.current.position.y = base;
    mound.current.scale.set(BASKET_R - 0.0004, Math.max(0.001, dose * 0.016), BASKET_R - 0.0004);
    puck.current.visible = !!w.tamped;
  });
  return (
    <NoRay>
      <group ref={ref} position={[GRINDER.x, PF_AT_GRINDER_Y, GRINDER.z + 0.05]}>
        <mesh geometry={geo.body} material={m.steelPolished} />
        {/* Bayonet lugs */}
        {[-1, 1].map((k) => (
          <RoundedBox key={k} args={[0.009, 0.005, 0.014]} radius={0.0015} smoothness={2} position={[k * 0.036, 0.0095, 0]} material={m.steelPolished} />
        ))}
        {/* Grounds: an even bed, a mound before tamping, a flat polished puck after */}
        <mesh ref={fill} position={[0, 0, 0]} material={m.puck}>
          <cylinderGeometry args={[BASKET_R - 0.0004, BASKET_R - 0.0004, 1, 48]} />
        </mesh>
        <mesh ref={mound} position={[0, 0.0095, 0]} material={m.grounds}>
          <sphereGeometry args={[1, 32, 16, 0, 2 * PI, 0, PI / 2]} />
        </mesh>
        <mesh ref={puck} position={[0, 0.0126, 0]} rotation-x={-PI / 2} material={m.puck}>
          <circleGeometry args={[BASKET_R - 0.0004, 48]} />
        </mesh>
        {/* Dual spout */}
        <mesh position={[0, -0.0185, 0]} material={m.steelPolished}>
          <cylinderGeometry args={[0.0085, 0.0075, 0.006, 32]} />
        </mesh>
        <RoundedBox args={[0.027, 0.005, 0.009]} radius={0.002} smoothness={2} position={[0, -0.022, 0]} material={m.steelPolished} />
        {[-0.009, 0.009].map((x) => (
          <mesh key={x} position={[x, -0.0255, 0]} material={m.steelPolished}>
            <cylinderGeometry args={[0.0034, 0.0025, 0.007, 20]} />
          </mesh>
        ))}
        {/* Neck, moulded handle and end cap */}
        <mesh position={[0, 0.0005, 0.044]} rotation-x={PI / 2 - 0.12} material={m.steelPolished}>
          <cylinderGeometry args={[0.0062, 0.0075, 0.026, 24]} />
        </mesh>
        <mesh geometry={geo.handle} position={[0, 0.002, 0.055]} rotation-x={PI / 2 - 0.12} material={m.blackPlastic} />
      </group>
    </NoRay>
  );
}

// ---------- Spring tamper, tamping mat, knock box ----------
function Accessories({ m, world }) {
  const tamper = useRef();
  const target = useMemo(() => new THREE.Vector3(), []);
  const geo = useMemo(
    () => ({
      base: lathe([[0, 0], [0.0261, 0], [0.0265, 0.0005], [0.0265, 0.0112], [0.0245, 0.012], [0, 0.012]], 64),
      collar: lathe([[0, 0.0122], [0.0302, 0.0122], [0.031, 0.013], [0.031, 0.0208], [0.0296, 0.022], [0, 0.022]], 64),
      handle: lathe(
        [
          [0, 0.0222],
          [0.0222, 0.0222],
          [0.0226, 0.0262],
          [0.0195, 0.035],
          [0.0168, 0.046],
          [0.0172, 0.055],
          [0.0205, 0.064],
          [0.0222, 0.0695],
          [0, 0.0695],
        ],
        64,
      ),
      cap: lathe([...arcPts(0, 0.0695, 0.0222, 0, PI / 2, 12).map(([x, y]) => [x, 0.0695 + (y - 0.0695) * 0.5])], 64),
      knock: lathe(
        [
          [0, 0],
          [0.058, 0],
          ...arcPts(0.058, 0.006, 0.006, -PI / 2, 0, 4),
          [0.066, 0.1],
          ...arcPts(0.0615, 0.1, 0.0045, 0, PI, 6),
          [0.054, 0.098],
          [0.052, 0.012],
          [0, 0.012],
        ],
        64,
      ),
    }),
    [],
  );
  useFrame((_, dt) => {
    const w = world.current;
    let tilt = 0;
    if (w.stage === 1) {
      const basketTop = 0.042 + 0.0125; // puck surface
      target.set(TAMP_MAT.x, w.tampLocked ? basketTop - 0.002 : basketTop + 0.05, TAMP_MAT.z - 0.02);
      tilt = ((w.tampLocked ? w.tampAngle : (w.tampLive ?? 0)) * PI) / 180;
    } else {
      target.copy(TAMPER_REST);
    }
    dampV(tamper.current.position, target, w.tampLocked && w.stage === 1 ? 14 : 5, dt);
    tamper.current.rotation.z = THREE.MathUtils.damp(tamper.current.rotation.z, tilt, 12, dt);
  });
  return (
    <NoRay>
      {/* Tamping mat with a raised corner lip */}
      <RoundedBox args={[0.17, 0.01, 0.13]} radius={0.004} smoothness={3} position={[TAMP_MAT.x, 0.005, TAMP_MAT.z]} material={m.rubber} />
      <RoundedBox args={[0.17, 0.022, 0.012]} radius={0.004} smoothness={3} position={[TAMP_MAT.x, 0.011, TAMP_MAT.z + 0.059]} material={m.rubber} />
      {/* Spring tamper: steel base, anodised depth collar, black handle, polished cap */}
      <group ref={tamper} position={TAMPER_REST}>
        <mesh geometry={geo.base} material={m.steelPolished} />
        <mesh geometry={geo.collar} material={m.anodized} />
        <mesh geometry={geo.handle} material={m.blackMatte} />
        <mesh geometry={geo.cap} material={m.chrome} />
      </group>
      {/* Knock box with a rubber-sleeved bar and a few spent pucks */}
      <group position={[0.31, 0, -0.14]}>
        <mesh geometry={geo.knock} material={m.blackMatte} />
        <mesh position={[0, 0.088, 0]} rotation-z={PI / 2} material={m.rubber}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.106, 24]} />
        </mesh>
        {[[-0.02, 0.012], [0.018, -0.015], [0.004, 0.022]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.02 + i * 0.006, z]} rotation={[0.3 * i - 0.3, i, 0.4 - 0.25 * i]} material={m.puck}>
            <cylinderGeometry args={[0.027, 0.026, 0.014, 32]} />
          </mesh>
        ))}
      </group>
    </NoRay>
  );
}

// ---------- Cup, saucer and liquid ----------
const CUP_INNER = [
  [0.008, 0.0],
  [0.016, 0.03],
  [0.03, 0.039],
  [0.045, 0.0442],
  [0.062, 0.0455],
];
const innerRadius = (y) => {
  for (let i = 1; i < CUP_INNER.length; i++) {
    const [y1, r1] = CUP_INNER[i];
    const [y0, r0] = CUP_INNER[i - 1];
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return CUP_INNER[CUP_INNER.length - 1][1];
};

function Cup({ m, world, onPour }) {
  const cupGeo = useMemo(
    () =>
      lathe([
        [0, 0],
        [0.026, 0],
        [0.028, 0.003],
        [0.036, 0.012],
        [0.044, 0.028],
        [0.048, 0.046],
        [0.0485, 0.061],
        [0.0478, 0.0625],
        [0.0455, 0.062],
        [0.0442, 0.045],
        [0.039, 0.03],
        [0.03, 0.016],
        [0.016, 0.009],
        [0, 0.008],
      ]),
    [],
  );
  const saucerGeo = useMemo(
    () =>
      lathe([
        [0, 0],
        [0.05, 0],
        [0.072, 0.006],
        [0.078, 0.011],
        [0.075, 0.012],
        [0.06, 0.008],
        [0.032, 0.0055],
        [0, 0.0055],
      ]),
    [],
  );
  const cup = useRef();
  const liquid = useRef();
  const hit = useRef();
  const plainMat = useMemo(() => m.espresso.clone(), [m]);
  // Wet, glossy surface; the texture already carries the foam's relief shading.
  const texMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
    [],
  );
  const texRef = useRef(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  const crema = useMemo(() => new THREE.Color(), []);

  useFrame((_, dt) => {
    const w = world.current;
    const onSaucer = w.stage >= 4;
    target.set(onSaucer ? SAUCER.x : 0, onSaucer ? SAUCER.y + 0.0055 : TRAY_TOP, onSaucer ? SAUCER.z : -0.03);
    // Lift the cup while it travels so it clears the tray edge.
    const far = cup.current.position.distanceTo(target);
    target.y += Math.min(0.04, far * 0.5);
    dampV(cup.current.position, target, 4, dt);

    const engine = w.engine;
    let level = 0;
    if (w.stage >= 2 && engine) {
      if (texRef.current?.image !== engine.canvas) {
        texRef.current?.dispose();
        const t = new THREE.CanvasTexture(engine.canvas);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        texRef.current = t;
        texMat.map = t;
        texMat.needsUpdate = true;
      }
      if (w.stage >= 4) {
        if (!engine.st.done || w.stage === 4) engine.update(dt);
        level = 0.3 + 0.65 * engine.st.fill;
      } else {
        level = 0.3 * Math.min(1.15, w.shot || 0);
      }
      texRef.current.needsUpdate = true;
      liquid.current.material = texMat;
    } else {
      liquid.current.material = plainMat;
      level = 0.3 * Math.min(1.15, w.shot || 0);
      crema.set('#5a2f16').lerp(new THREE.Color('#c48d55'), Math.min(1, (w.shot || 0) * 1.5) * (w.cremaTone ?? 0.5));
      plainMat.color.copy(crema);
    }
    const y = 0.008 + level * 0.052;
    liquid.current.visible = level > 0.01;
    liquid.current.position.y = y;
    hit.current.position.y = y;
    hit.current.visible = w.stage === 4;
    const r = innerRadius(y) - 0.0004;
    liquid.current.scale.set(r, r, 1);
  });

  // Pointer hits on a wide invisible plane at liquid height, so pressing anywhere on or
  // near the cup steers the pitcher; the engine only pours when it's over the liquid.
  const local = useMemo(() => new THREE.Vector3(), []);
  const toGrid = (e) => {
    const r = liquid.current.scale.x;
    cup.current.worldToLocal(local.copy(e.point));
    return [CUP_HALF + (local.x / r) * RAD, CUP_HALF + (local.z / r) * RAD];
  };
  return (
    <group>
      <mesh geometry={saucerGeo} material={m.ceramic} position={SAUCER} />
      <group ref={cup} position={[0, TRAY_TOP, -0.03]}>
        {/* Handle faces away from the pitcher, which pours from the right. */}
        <NoRay rotation-y={PI}>
          <mesh geometry={cupGeo} material={m.ceramic} />
          <mesh position={[0.054, 0.036, 0]} rotation-z={-0.15} material={m.ceramic}>
            <torusGeometry args={[0.013, 0.0042, 16, 32, PI * 1.35]} />
          </mesh>
        </NoRay>
        <mesh ref={liquid} rotation-x={-PI / 2} raycast={() => null}>
          <circleGeometry args={[1, 64]} />
        </mesh>
        <mesh
          ref={hit}
          rotation-x={-PI / 2}
          onPointerDown={(e) => {
            if (world.current.stage !== 4) return;
            const g = toGrid(e);
            e.stopPropagation();
            e.target.setPointerCapture?.(e.pointerId);
            onPour('down', g);
          }}
          onPointerMove={(e) => {
            if (world.current.stage === 4) onPour('move', toGrid(e));
          }}
          onPointerUp={() => onPour('up')}
          onPointerOut={() => onPour('out')}
        >
          <planeGeometry args={[0.4, 0.4]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

// ---------- Milk pitcher ----------
// The spout is pulled out of the rim itself, so it reads as pressed steel. LIP is where the
// spout's lip ends up (local -x side), used to place the pitcher while pouring.
const LIP = [-0.046, 0.104];
function Pitcher({ m, world }) {
  const geo = useMemo(() => {
    const g = lathe(
      [
        [0, 0],
        [0.035, 0],
        ...arcPts(0.035, 0.004, 0.004, -PI / 2, 0, 4),
        [0.041, 0.04],
        [0.038, 0.085],
        [0.0362, 0.0985],
        ...arcPts(0.03525, 0.0985, 0.00095, 0, PI, 4),
        [0.0365, 0.085],
        [0.0395, 0.04],
        [0.0375, 0.003],
        [0, 0.003],
      ],
      96,
    );
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const side = Math.max(0, -x / Math.hypot(x, z || 1e-9)) ** 5;
      const h = THREE.MathUtils.smoothstep(y, 0.062, 0.1);
      p.setXYZ(i, x - side * h * 0.0105, y + side * h * h * 0.0045, z * (1 - side * h * 0.12));
    }
    g.computeVertexNormals();
    const handle = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.034, 0.091, 0),
        new THREE.Vector3(0.056, 0.089, 0),
        new THREE.Vector3(0.067, 0.066, 0),
        new THREE.Vector3(0.061, 0.032, 0),
        new THREE.Vector3(0.038, 0.02, 0),
      ]),
      40,
      0.0036,
      12,
    );
    return { body: g, handle };
  }, []);
  const ref = useRef();
  const milk = useRef();
  const stream = useRef();
  const target = useMemo(() => new THREE.Vector3(), []);
  const lip = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const w = world.current;
    const t = clock.elapsedTime;
    let tilt = 0;
    let speed = 4;
    stream.current.visible = false;
    const milkY = 0.05 + Math.min(0.9, w.stretch ?? 0) * 0.028;
    if (w.stage === 3) {
      // Stretching: tip just at the surface (the barista lowers the pitcher as the milk
      // grows). Texturing: tip sunk a centimetre or so, pitcher tilted to spin a vortex.
      const depth = w.tip === 'deep' ? 0.016 : 0.002;
      target.set(WAND_TIP.x + 0.012, WAND_TIP.y + depth - milkY, WAND_TIP.z + 0.012);
      tilt = w.tip === 'deep' ? 0.16 : 0.08;
    } else if (w.stage === 4 && w.engine?.st.h != null) {
      const e = w.engine.st;
      const cupY = SAUCER.y + 0.0055;
      const level = cupY + 0.008 + (0.3 + 0.65 * e.fill) * 0.052;
      // Pour point in world space (grid -> cup surface).
      // Waiting off to the right until the pointer comes onto the cup.
      let px = SAUCER.x + 0.07;
      let pz = SAUCER.z + 0.02;
      if (e.gx != null) {
        px = SAUCER.x;
        pz = SAUCER.z;
        const r = innerRadius(level - cupY);
        px += ((e.gx - (N + 1) / 2) / RAD) * r;
        pz += ((e.gy - (N + 1) / 2) / RAD) * r;
      }
      // Spout height follows the player: about 10 cm up to mix, almost touching to draw.
      const height = e.gx == null ? 0.09 : 0.008 + e.h * 0.085;
      tilt = e.gx == null ? 0.5 : 1.0 + e.fill * 0.5 + e.f * 0.1;
      // Place the pitcher so its spout lip sits above the pour point.
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      const lx = LIP[0] * c - LIP[1] * s;
      const ly = LIP[0] * s + LIP[1] * c;
      target.set(px - lx, level + height - ly, pz);
      speed = 14;
      if (e.f > 0.02 && e.gx != null) {
        lip.set(px, level + height, pz);
        stream.current.visible = true;
        stream.current.position.set(px, (lip.y + level) / 2, pz);
        // A falling stream thins out, so a high pour lands as a thin thread.
        const thick = (0.5 + e.f * 0.6) * (1 - 0.4 * e.h);
        stream.current.scale.set(thick, lip.y - level, thick);
      }
    } else {
      target.copy(PITCHER_REST);
    }
    dampV(ref.current.position, target, speed, dt);
    ref.current.rotation.z = THREE.MathUtils.damp(ref.current.rotation.z, tilt, speed, dt);
    // Milk: stretches (rises) as it's steamed, spins while steaming, hidden while pouring.
    milk.current.visible = w.stage !== 4 && w.stage !== 5;
    milk.current.position.y = milkY;
    // Rolling milk spins; stretching milk just shivers.
    if (w.steaming) milk.current.rotation.z += w.tip === 'deep' ? dt * 9 : Math.sin(t * 40) * 0.01;
  });
  return (
    <NoRay>
      <group ref={ref} position={PITCHER_REST}>
        <mesh geometry={geo.body} material={m.steelPolished} />
        <mesh geometry={geo.handle} scale={[1, 1, 1.9]} material={m.steelPolished} />
        <mesh ref={milk} rotation-x={-PI / 2} position={[0, 0.05, 0]} material={m.milk}>
          <circleGeometry args={[0.039, 48]} />
        </mesh>
      </group>
      <mesh ref={stream} material={m.milk} visible={false}>
        <cylinderGeometry args={[0.0028, 0.0035, 1, 16]} />
      </mesh>
    </NoRay>
  );
}

// ---------- Particles: falling grounds, espresso streams, steam ----------
function Grounds({ world }) {
  const COUNT = 140;
  const ref = useRef();
  const data = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const vel = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) pos[i * 3 + 1] = -1;
    return { pos, vel };
  }, []);
  useFrame((_, dt) => {
    const on = world.current.grinding;
    const { pos, vel } = data;
    const top = 0.098;
    const dose = Math.min(1.3, (world.current.dose || 0) / 18);
    const bottom = PF_AT_GRINDER_Y + 0.0095 * Math.min(1, dose) + dose * 0.016;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      if (pos[k + 1] < bottom) {
        if (on && Math.random() < 0.25) {
          pos[k] = GRINDER.x + (Math.random() - 0.5) * 0.01;
          pos[k + 1] = top - Math.random() * 0.01;
          pos[k + 2] = GRINDER.z + 0.048 + (Math.random() - 0.5) * 0.01;
          vel[i] = 0.1 + Math.random() * 0.15;
        } else {
          pos[k + 1] = -1;
          continue;
        }
      }
      vel[i] += 9.8 * dt * 0.4;
      pos[k + 1] -= vel[i] * dt;
      pos[k] += (Math.random() - 0.5) * 0.0006;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#3b2416" size={0.0028} />
    </points>
  );
}

const STREAM_DARK = new THREE.Color('#3a1a0b');
const STREAM_GOLD = new THREE.Color('#9a5a26');
const STREAM_BLOND = new THREE.Color('#d6a45e');
function EspressoStreams({ world }) {
  const refs = useRef([]);
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: STREAM_DARK, roughness: 0.15, clearcoat: 0.8, transparent: true, opacity: 0.95 }),
    [],
  );
  useFrame(({ clock }) => {
    const w = world.current;
    // Dark first drips, a golden middle, then pale "blonding" as the puck runs dry.
    const tone = w.streamTone ?? 0;
    if (tone < 0.5) mat.color.copy(STREAM_DARK).lerp(STREAM_GOLD, tone / 0.5);
    else mat.color.copy(STREAM_GOLD).lerp(STREAM_BLOND, (tone - 0.5) / 0.5);
    const spurt = (w.channel ?? 0) > 0.15;
    const level = TRAY_TOP + 0.008 + 0.3 * Math.min(1.15, w.shot || 0) * 0.052;
    const top = BASKET_IN_GROUP.y - 0.029;
    refs.current.forEach((s, i) => {
      if (!s) return;
      // A channelling puck spurts unevenly from one spout.
      const flicker = spurt && i === 1 && Math.sin(clock.elapsedTime * 17) > 0.4;
      s.visible = !!w.flowing && w.stage === 2 && !flicker;
      const len = top - level;
      s.position.y = (top + level) / 2;
      const wob = (1 + Math.sin(clock.elapsedTime * 25 + i) * 0.15) * (spurt && i === 0 ? 1.4 : 1);
      s.scale.set(wob, len, wob);
    });
  });
  return (
    <NoRay>
      {[-0.009, 0.009].map((x, i) => (
        <mesh
          key={x}
          ref={(r) => {
            refs.current[i] = r;
          }}
          position={[x * 0.6, 0.1, -0.03]}
          material={mat}
          visible={false}
        >
          <cylinderGeometry args={[0.0012, 0.0016, 1, 10]} />
        </mesh>
      ))}
    </NoRay>
  );
}

// Steam from the wand while steaming, and wisps off the latte once it's poured.
const steamSource = (w, out) => {
  if (w.steaming) return out.set(WAND_TIP.x, WAND_TIP.y - 0.005, WAND_TIP.z) && { spread: 0.04, rate: 0.15, rise: 0.07, size: 0.06, alpha: 0.35 };
  if (w.stage >= 4 && w.engine && w.engine.st.fill > 0.3)
    return out.set(SAUCER.x, 0.065, SAUCER.z) && { spread: 0.06, rate: 0.03, rise: 0.03, size: 0.05, alpha: 0.12 };
  return null;
};

function Steam({ world }) {
  const COUNT = 28;
  const dot = useMemo(makeSoftDot, []);
  const sprites = useRef([]);
  const parts = useMemo(() => Array.from({ length: COUNT }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0 })), []);
  const origin = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const src = steamSource(world.current, origin);
    parts.forEach((p, i) => {
      const s = sprites.current[i];
      if (!s) return;
      if (p.life <= 0) {
        if (src && Math.random() < src.rate) {
          p.life = 1;
          p.src = src;
          p.x = origin.x + (Math.random() - 0.5) * src.spread;
          p.y = origin.y;
          p.z = origin.z + (Math.random() - 0.5) * src.spread;
          p.vx = (Math.random() - 0.5) * 0.02;
          p.vz = (Math.random() - 0.5) * 0.02;
        } else {
          s.visible = false;
          return;
        }
      }
      p.life -= dt * 0.7;
      p.y += dt * p.src.rise;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      s.visible = true;
      s.position.set(p.x, p.y, p.z);
      const size = 0.02 + (1 - p.life) * p.src.size;
      s.scale.set(size, size, size);
      s.material.opacity = Math.sin(p.life * PI) * p.src.alpha;
    });
  });
  return (
    <group>
      {parts.map((_, i) => (
        <sprite
          key={i}
          ref={(r) => {
            sprites.current[i] = r;
          }}
          raycast={() => null}
          visible={false}
        >
          <spriteMaterial map={dot} transparent depthWrite={false} opacity={0} color="#ffffff" />
        </sprite>
      ))}
    </group>
  );
}

// ---------- Camera ----------
function CameraRig({ world }) {
  const { camera } = useThree();
  const look = useMemo(() => INTRO[1].clone(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const started = useRef(false);
  useEffect(() => {
    camera.position.copy(INTRO[0]);
    camera.lookAt(INTRO[1]);
  }, [camera]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const w = world.current;
    if (!started.current && t > 0.4) started.current = true;
    const [p, l] = started.current ? SHOTS[w.stage] : INTRO;
    pos.copy(p);
    if (w.stage === 5) {
      // Slow orbit around the finished cup.
      const a = t * 0.35;
      pos.set(SAUCER.x + Math.sin(a) * 0.3, 0.22, SAUCER.z + Math.cos(a) * 0.3);
    } else {
      // A little handheld drift.
      pos.x += Math.sin(t * 0.5) * 0.006;
      pos.y += Math.sin(t * 0.37) * 0.004;
    }
    // Position eases slower than the gaze, so moves sweep in an arc.
    dampV(camera.position, pos, 2.2, dt);
    dampV(look, l, 3.2, dt);
    camera.lookAt(look);
  });
  return null;
}

// Every mesh casts and receives shadows (sprites and points are skipped).
function Shadows() {
  const { scene } = useThree();
  useEffect(() => {
    scene.traverse((o) => {
      if (o.isMesh && o.material.opacity > 0) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [scene]);
  return null;
}

// ---------- Scene ----------
function Scene({ world, onPour }) {
  const m = useMaterials();
  return (
    <>
      <color attach="background" args={['#dcd8d1']} />
      <fog attach="fog" args={['#dcd8d1', 1.2, 3]} />
      <ambientLight intensity={0.15} />
      <directionalLight
        position={[-0.5, 1.1, 0.7]}
        intensity={1.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.002}
        shadow-camera-left={-0.6}
        shadow-camera-right={0.6}
        shadow-camera-top={0.6}
        shadow-camera-bottom={-0.6}
        shadow-camera-near={0.3}
        shadow-camera-far={2.5}
      />
      <Shadows />
      <pointLight position={[0, 0.65, -0.25]} intensity={0.25} color="#ffd9a8" distance={1.5} />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#b3aea6']} />
        {/* Soft studio: big window to the left, ceiling panel, warm bounce from the right */}
        <Lightformer form="rect" intensity={3.2} position={[-3, 2, 1]} rotation-y={PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 0]} rotation-x={PI / 2} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#ffe6c8" position={[3, 1, 1]} rotation-y={-PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[0, 1, 4]} scale={[6, 2, 1]} />
        {/* Tall strip softboxes: the long highlights that run down stainless panels */}
        <Lightformer form="rect" intensity={6} position={[-1.6, 1.2, 2.4]} rotation-y={0.6} scale={[0.35, 3, 1]} />
        <Lightformer form="rect" intensity={4} position={[1.8, 1.2, 2.2]} rotation-y={-0.7} scale={[0.25, 3, 1]} />
        <Lightformer form="rect" intensity={3} position={[0.2, 1.5, 3]} scale={[2.5, 0.12, 1]} />
        {/* Counter-toned floor, a little darker than the room, so steel shows a soft horizon */}
        <Lightformer form="rect" intensity={0.22} color="#d8d2c8" position={[0, -1.2, 0]} rotation-x={-PI / 2} scale={[8, 8, 1]} />
      </Environment>
      <Room />
      <BambinoPlus m={m} world={world} />
      <Opus m={m} world={world} />
      <Portafilter m={m} world={world} />
      <Accessories m={m} world={world} />
      <Cup m={m} world={world} onPour={onPour} />
      <Pitcher m={m} world={world} />
      <Grounds world={world} />
      <EspressoStreams world={world} />
      <Steam world={world} />
      <ContactShadows position={[0, 0.0005, 0]} scale={1.6} resolution={1024} blur={2.5} opacity={0.35} far={0.25} />
      <CameraRig world={world} />
    </>
  );
}

export default function CoffeeScene({ world, pouring }) {
  const onPour = (type, g) => {
    const e = world.current.engine;
    if (!e) return;
    if (type === 'down') {
      e.move(...g);
      e.st.down = true;
    } else if (type === 'move') e.move(...g);
    else if (type === 'up') e.st.down = false;
    else if (type === 'out') e.leave();
  };
  useEffect(() => {
    const up = () => {
      const e = world.current.engine;
      if (e) e.st.down = false;
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, [world]);
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 38, near: 0.01, far: 10, position: INTRO[0].toArray() }}
      // R3F's default soft type is gone from recent three.js; ask for plain PCF explicitly.
      shadows={{ type: THREE.PCFShadowMap }}
      gl={{ antialias: true, toneMappingExposure: 0.95 }}
      // Only capture touch while pouring, so the page still scrolls past the scene on phones.
      style={{ touchAction: pouring ? 'none' : 'pan-y' }}
    >
      <Scene world={world} onPour={onPour} />
    </Canvas>
  );
}
