// 3D home espresso bar: Breville Bambino Plus, Fellow Opus 2, Normcore tamper, mat and
// knock box, a cup and a milk pitcher. The camera flies between stations as the game
// advances, and the latte art simulation is painted onto the cup's liquid surface.
// Everything is modelled in metres. Game state arrives through the mutable `world` ref.
import React, { useEffect, useMemo, useRef } from 'react';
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
function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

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

// Drip tray grill: slots in stainless.
const makeGrill = () =>
  canvasTexture(256, (g, s) => {
    g.fillStyle = '#d9d9dc';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#2a2a2c';
    for (let y = 14; y < s - 10; y += 18) {
      for (let x = 12; x < s - 12; x += 58) {
        g.beginPath();
        g.roundRect(x, y, 46, 7, 3.5);
        g.fill();
      }
    }
  });

// Fine horizontal streaks to fake brushed steel.
const makeBrushed = () => {
  const t = canvasTexture(512, (g, s) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    for (let n = 0; n < 1400; n++) {
      const v = 110 + Math.random() * 40;
      g.strokeStyle = `rgba(${v},${v},${v},0.5)`;
      g.lineWidth = Math.random() * 1.5;
      const y = Math.random() * s;
      const x = Math.random() * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 40 + Math.random() * 200, y);
      g.stroke();
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
};

const makeSoftDot = () =>
  canvasTexture(64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

// ---------- Materials ----------
function useMaterials() {
  return useMemo(() => {
    const brushed = makeBrushed();
    return {
      steel: new THREE.MeshStandardMaterial({ color: '#cfd0d4', metalness: 1, roughness: 0.3, roughnessMap: brushed }),
      steelPolished: new THREE.MeshStandardMaterial({ color: '#e2e3e6', metalness: 1, roughness: 0.12 }),
      steelDark: new THREE.MeshStandardMaterial({ color: '#8d8e93', metalness: 1, roughness: 0.4 }),
      blackMatte: new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.75 }),
      blackPlastic: new THREE.MeshStandardMaterial({ color: '#202022', roughness: 0.45 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.95 }),
      opusWhite: new THREE.MeshStandardMaterial({ color: '#ebe8e2', roughness: 0.82 }),
      smoke: new THREE.MeshPhysicalMaterial({
        color: '#3b3a38',
        roughness: 0.1,
        transmission: 0.6,
        thickness: 0.01,
        transparent: true,
        opacity: 0.85,
      }),
      ceramic: new THREE.MeshPhysicalMaterial({ color: '#fbfaf7', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
      grounds: new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: 1 }),
      puck: new THREE.MeshStandardMaterial({ color: '#2e1c12', roughness: 0.9 }),
      espresso: new THREE.MeshPhysicalMaterial({ color: '#5b3016', roughness: 0.2, clearcoat: 0.6, transparent: true, opacity: 0.92 }),
      milk: new THREE.MeshPhysicalMaterial({ color: '#fbf7ef', roughness: 0.35, clearcoat: 0.3 }),
    };
  }, []);
}

// ---------- Small helpers ----------
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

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

// ---------- Breville Bambino Plus ----------
function BambinoPlus({ m, world }) {
  const grill = useMemo(makeGrill, []);
  const wand = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.09, 0.255, -0.11),
          new THREE.Vector3(0.118, 0.252, -0.09),
          new THREE.Vector3(0.124, 0.215, -0.05),
          new THREE.Vector3(0.127, 0.15, -0.02),
          WAND_TIP,
        ]),
        48,
        0.0045,
        12,
      ),
    [],
  );
  const lights = useRef([]);
  useFrame(({ clock }) => {
    const w = world.current;
    const pulse = 0.6 + 0.4 * Math.sin(clock.elapsedTime * 6);
    lights.current.forEach((mat, i) => {
      if (!mat) return;
      const active = (i === 1 && w.shotRunning) || (i === 3 && w.steaming);
      mat.emissiveIntensity = active ? 2.5 * pulse : 0.35;
    });
  });
  return (
    <group>
      {/* Body */}
      <RoundedBox args={[0.19, 0.31, 0.24]} radius={0.012} smoothness={4} position={[0, 0.155, -0.2]} material={m.steel} />
      {/* Upper front that houses the group */}
      <RoundedBox args={[0.17, 0.075, 0.07]} radius={0.01} smoothness={4} position={[0, 0.245, -0.075]} material={m.steel} />
      {/* Black lower front panel */}
      <mesh position={[0, 0.11, -0.0795]}>
        <planeGeometry args={[0.17, 0.16]} />
        <meshStandardMaterial color="#1e1e20" roughness={0.3} metalness={0.2} />
      </mesh>
      {/* Group head */}
      <mesh position={[0, GROUP_Y, -0.03]} material={m.steelDark}>
        <cylinderGeometry args={[0.042, 0.04, 0.03, 48]} />
      </mesh>
      <mesh position={[0, GROUP_Y + 0.02, -0.055]} material={m.steel}>
        <boxGeometry args={[0.06, 0.02, 0.05]} />
      </mesh>
      {/* Drip tray and grill */}
      <mesh position={[0, TRAY_TOP / 2, -0.035]} material={m.steel}>
        <boxGeometry args={[0.19, TRAY_TOP, 0.2]} />
      </mesh>
      <mesh position={[0, TRAY_TOP + 0.0006, -0.005]} rotation-x={-PI / 2}>
        <planeGeometry args={[0.175, 0.13]} />
        <meshStandardMaterial map={grill} metalness={0.9} roughness={0.35} />
      </mesh>
      {/* Buttons on top: 1 cup, 2 cup, temp, steam */}
      {[-0.054, -0.018, 0.018, 0.054].map((x, i) => (
        <group key={x} position={[x, 0.311, -0.11]}>
          <mesh material={m.blackPlastic}>
            <cylinderGeometry args={[0.012, 0.012, 0.004, 32]} />
          </mesh>
          <mesh position={[0, 0.0022, 0]} rotation-x={-PI / 2}>
            <ringGeometry args={[0.006, 0.0075, 32]} />
            <meshStandardMaterial
              ref={(r) => {
                lights.current[i] = r;
              }}
              color="#ffffff"
              emissive="#ffffff"
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      ))}
      {/* Steam wand */}
      <mesh geometry={wand} material={m.steelPolished} />
      <mesh position={[0.09, 0.255, -0.112]} rotation-z={PI / 2} material={m.blackPlastic}>
        <cylinderGeometry args={[0.009, 0.009, 0.014, 24]} />
      </mesh>
      {/* Water tank at the back */}
      <mesh position={[0, 0.15, -0.335]}>
        <boxGeometry args={[0.17, 0.26, 0.03]} />
        <meshPhysicalMaterial color="#c8d6dc" roughness={0.05} transmission={0.8} thickness={0.02} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

// ---------- Fellow Opus 2 ----------
function Opus({ m, world }) {
  const ref = useRef();
  const dial = useRef();
  useFrame(({ clock }, dt) => {
    const g = world.current.grinding;
    ref.current.position.x = GRINDER.x + (g ? Math.sin(clock.elapsedTime * 90) * 0.0006 : 0);
    const target = (((world.current.grindSize ?? 5) - 5) / 10) * PI * 1.2;
    dial.current.rotation.y = THREE.MathUtils.damp(dial.current.rotation.y, target, 8, dt);
  });
  return (
    <group ref={ref} position={GRINDER}>
      <RoundedBox args={[0.13, 0.022, 0.19]} radius={0.008} smoothness={3} position={[0, 0.011, 0.02]} material={m.opusWhite} />
      {/* Body */}
      <mesh position={[0, 0.2, -0.03]} material={m.opusWhite}>
        <cylinderGeometry args={[0.06, 0.062, 0.2, 64]} />
      </mesh>
      {/* Grind dial ring */}
      <mesh position={[0, 0.27, -0.03]}>
        <cylinderGeometry args={[0.0635, 0.0635, 0.024, 64]} />
        <meshStandardMaterial color="#dcd8d0" roughness={0.6} />
      </mesh>
      {/* Dial marker: turns with the grind setting */}
      <group ref={dial} position={[0, 0.27, -0.03]}>
        <mesh position={[0, 0, 0.0635]} material={m.blackMatte}>
          <boxGeometry args={[0.003, 0.012, 0.002]} />
        </mesh>
      </group>
      {/* Smoked hopper lid */}
      <mesh position={[0, 0.315, -0.03]} material={m.smoke}>
        <cylinderGeometry args={[0.058, 0.06, 0.03, 64]} />
      </mesh>
      {/* Neck and chute above the portafilter */}
      <mesh position={[0, 0.085, -0.045]} material={m.opusWhite}>
        <cylinderGeometry args={[0.03, 0.03, 0.13, 40]} />
      </mesh>
      <mesh position={[0, 0.108, 0.045]} material={m.opusWhite}>
        <boxGeometry args={[0.04, 0.018, 0.05]} />
      </mesh>
      {/* Power button */}
      <mesh position={[0.045, 0.012, 0.11]} rotation-x={PI / 2} material={m.opusWhite}>
        <cylinderGeometry args={[0.006, 0.006, 0.004, 24]} />
      </mesh>
    </group>
  );
}

// ---------- Portafilter (with grounds) ----------
function Portafilter({ m, world }) {
  const ref = useRef();
  const mound = useRef();
  const puck = useRef();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const w = world.current;
    const s = w.stage;
    if (s === 0) target.set(GRINDER.x, 0.036, GRINDER.z + 0.05);
    else if (s === 1) target.set(TAMP_MAT.x, 0.042, TAMP_MAT.z - 0.02);
    else target.copy(BASKET_IN_GROUP);
    // Rise before swinging in so it never cuts through the machine.
    dampV(ref.current.position, target, 5, dt);
    const locked = s >= 2 && ref.current.position.distanceTo(BASKET_IN_GROUP) < 0.01;
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, s >= 2 && !locked ? -0.5 : 0, 6, dt);
    const dose = Math.min(1.3, (w.dose || 0) / 18);
    mound.current.visible = !w.tamped && dose > 0.01;
    mound.current.scale.set(0.033, Math.max(0.001, dose * 0.016), 0.033);
    puck.current.visible = !!w.tamped;
  });
  return (
    <NoRay>
      <group ref={ref} position={[GRINDER.x, 0.036, GRINDER.z + 0.05]}>
        {/* Basket + ears */}
        <mesh material={m.steelPolished}>
          <cylinderGeometry args={[0.038, 0.034, 0.028, 48, 1, true]} />
        </mesh>
        <mesh position={[0, 0.0135, 0]} rotation-x={-PI / 2} material={m.steelPolished}>
          <ringGeometry args={[0.033, 0.0395, 48]} />
        </mesh>
        <mesh position={[0, -0.012, 0]} material={m.steel}>
          <cylinderGeometry args={[0.034, 0.03, 0.006, 48]} />
        </mesh>
        <mesh position={[0, 0.006, 0]} material={m.puck}>
          <cylinderGeometry args={[0.034, 0.034, 0.012, 40]} />
        </mesh>
        {/* Grounds: a mound before tamping, a flat puck after */}
        <mesh ref={mound} position={[0, 0.012, 0]} material={m.grounds}>
          <sphereGeometry args={[1, 32, 16, 0, 2 * PI, 0, PI / 2]} />
        </mesh>
        <mesh ref={puck} position={[0, 0.0125, 0]} rotation-x={-PI / 2} material={m.puck}>
          <circleGeometry args={[0.034, 40]} />
        </mesh>
        {/* Spouts */}
        {[-0.009, 0.009].map((x) => (
          <mesh key={x} position={[x, -0.022, 0]} material={m.steel}>
            <cylinderGeometry args={[0.004, 0.003, 0.014, 16]} />
          </mesh>
        ))}
        {/* Handle */}
        <mesh position={[0, 0.002, 0.05]} rotation-x={PI / 2 - 0.08} material={m.steel}>
          <cylinderGeometry args={[0.008, 0.009, 0.03, 20]} />
        </mesh>
        <mesh position={[0, 0.006, 0.112]} rotation-x={PI / 2 - 0.08} material={m.blackPlastic}>
          <capsuleGeometry args={[0.012, 0.085, 8, 20]} />
        </mesh>
      </group>
    </NoRay>
  );
}

// ---------- Normcore tamper, tamping mat, knock box ----------
function Accessories({ m, world }) {
  const tamper = useRef();
  const target = useMemo(() => new THREE.Vector3(), []);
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
      {/* Tamping mat */}
      <RoundedBox args={[0.17, 0.012, 0.13]} radius={0.004} position={[TAMP_MAT.x, 0.006, TAMP_MAT.z]} material={m.rubber} />
      {/* Spring tamper: steel base, black body, steel cap */}
      <group ref={tamper} position={TAMPER_REST}>
        <mesh position={[0, 0.006, 0]} material={m.steelPolished}>
          <cylinderGeometry args={[0.0265, 0.0265, 0.012, 48]} />
        </mesh>
        <mesh position={[0, 0.016, 0]} material={m.blackMatte}>
          <cylinderGeometry args={[0.031, 0.031, 0.01, 48]} />
        </mesh>
        <mesh position={[0, 0.045, 0]} material={m.blackMatte}>
          <cylinderGeometry args={[0.019, 0.024, 0.05, 40]} />
        </mesh>
        <mesh position={[0, 0.074, 0]} material={m.steel}>
          <sphereGeometry args={[0.02, 32, 16, 0, 2 * PI, 0, PI / 2]} />
        </mesh>
      </group>
      {/* Knock box */}
      <group position={[0.31, 0, -0.14]}>
        <mesh position={[0, 0.055, 0]} material={m.blackMatte}>
          <cylinderGeometry args={[0.065, 0.06, 0.11, 48]} />
        </mesh>
        <mesh position={[0, 0.1, 0]} rotation-z={PI / 2} material={m.rubber}>
          <cylinderGeometry args={[0.008, 0.008, 0.13, 16]} />
        </mesh>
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
function Pitcher({ m, world }) {
  const geo = useMemo(
    () =>
      lathe([
        [0, 0],
        [0.037, 0],
        [0.039, 0.004],
        [0.041, 0.04],
        [0.038, 0.085],
        [0.036, 0.1],
        [0.0345, 0.1],
        [0.0365, 0.085],
        [0.0395, 0.04],
        [0.0375, 0.003],
        [0, 0.003],
      ]),
    [],
  );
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
      // Place the pitcher so its spout lip (rim at local -x) sits above the pour point.
      const c = Math.cos(tilt);
      const s = Math.sin(tilt);
      const lx = -0.037 * c - 0.1 * s;
      const ly = -0.037 * s + 0.1 * c;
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
        <mesh geometry={geo} material={m.steelPolished} />
        {/* Spout lip on the -x side */}
        <mesh position={[-0.038, 0.097, 0]} rotation-z={0.6} material={m.steelPolished}>
          <coneGeometry args={[0.012, 0.022, 24, 1, true, PI / 2, PI]} />
        </mesh>
        {/* Handle on the +x side */}
        <mesh position={[0.049, 0.055, 0]} rotation-z={-PI / 2} material={m.steelPolished}>
          <torusGeometry args={[0.022, 0.004, 12, 32, PI]} />
        </mesh>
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
    const top = 0.099;
    const bottom = 0.052 + Math.min(1.3, (world.current.dose || 0) / 18) * 0.016;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      if (pos[k + 1] < bottom) {
        if (on && Math.random() < 0.25) {
          pos[k] = GRINDER.x + (Math.random() - 0.5) * 0.012;
          pos[k + 1] = top - Math.random() * 0.01;
          pos[k + 2] = GRINDER.z + 0.05 + (Math.random() - 0.5) * 0.012;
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
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#bdb8b0']} />
        {/* Soft studio: big window to the left, ceiling panel, warm bounce from the right */}
        <Lightformer form="rect" intensity={3} position={[-3, 2, 1]} rotation-y={PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={2} position={[0, 4, 0]} rotation-x={PI / 2} scale={[5, 5, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffe6c8" position={[3, 1, 1]} rotation-y={-PI / 2} scale={[3, 2, 1]} />
        <Lightformer form="rect" intensity={0.5} position={[0, 1, 4]} scale={[6, 2, 1]} />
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
