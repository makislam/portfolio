import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { LeadershipDetail } from '@/components/portfolio/LeadershipPins';

// Illustrated landscape with hand-penned hotspots drawn over it, shown edge to edge.
// Items are matched to spots by their `scene` key: cadets, church, fellowship, mecha, frisbee,
// podcast, running and coffee. The last three aren't in the painting, so they're inked on top (`sketch`).
// Coordinates are in the original image's pixels (landscape.jpg, 1024 x 547). The full-width
// version (landscape-full.*) is that image with its drawn frame cropped off, so the overlay's
// viewBox starts at the crop origin and the coordinates stay as they are.

const CROP = { x: 23, y: 21, w: 977, h: 506 };
const INK = '#2B2622';
const PAPER = '#F7F3EA';
const RUST = '#C8553D';
const HAND = "'Caveat', 'Segoe Print', 'Bradley Hand', cursive";

// target: dashed ring around the feature. label: where the text sits (anchor = text-anchor).
// arrow: hand-drawn pointer from the label to the ring. kind: ring style.
const SPOTS = {
  cadets: {
    tag: 'Air Cadets',
    target: { cx: 230, cy: 88, rx: 48, ry: 24 },
    label: { x: 300, y: 50, anchor: 'start' },
    arrow: 'M296 52 C282 54 276 60 272 72',
    kind: 'dotted',
  },
  church: {
    tag: 'Church',
    target: { cx: 142, cy: 338, rx: 62, ry: 96 },
    label: { x: 34, y: 222, anchor: 'start' },
    arrow: 'M92 230 C102 236 106 242 110 252',
    kind: 'dashed',
  },
  fellowship: {
    tag: 'Fellowship',
    target: { cx: 690, cy: 344, rx: 54, ry: 40 },
    label: { x: 690, y: 250, anchor: 'middle' },
    pin: { x: 690, y: 302 },
    kind: 'dashed',
  },
  mecha: {
    tag: 'Robotics',
    target: { cx: 828, cy: 348, rx: 64, ry: 34 },
    label: { x: 988, y: 290, anchor: 'end' },
    arrow: 'M928 298 C912 306 896 314 884 326',
    kind: 'dashed',
  },
  frisbee: {
    tag: 'Ultimate Frisbee',
    target: { cx: 378, cy: 458, rx: 104, ry: 34 },
    label: { x: 290, y: 414, anchor: 'end' },
    arrow: 'M294 410 C306 412 314 420 318 432',
    kind: 'arc',
  },
  podcast: {
    tag: 'Gospel Sharing',
    sketch: { type: 'mast', x: 296, y: 234 },
    target: { cx: 296, cy: 214, rx: 20, ry: 30 },
    label: { x: 262, y: 184, anchor: 'end' },
    arrow: 'M264 186 C271 188 274 192 276 198',
    kind: 'dashed',
  },
  running: {
    tag: 'Running',
    sketch: { type: 'runner', x: 318, y: 352 },
    target: { cx: 312, cy: 338, rx: 30, ry: 20 },
    label: { x: 300, y: 312, anchor: 'start' },
    kind: 'dashed',
  },
  coffee: {
    tag: 'Coffee',
    sketch: { type: 'picnic', x: 540, y: 402 },
    target: { cx: 539, cy: 395, rx: 36, ry: 20 },
    label: { x: 498, y: 358, anchor: 'end' },
    arrow: 'M500 360 C509 362 514 368 516 376',
    kind: 'dashed',
  },
};

// Hamburger in the map's corner listing every spot, for when the labels are small or easy to miss.
function MapMenu({ spots, byScene, onOpen, onHover }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="absolute left-3 top-3 z-10 md:left-4 md:top-4" style={{ fontFamily: HAND }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? 'Close list of places' : 'List all places on the map'}
        className="flex h-10 w-10 items-center justify-center rounded-full border shadow-sm transition-transform hover:scale-105"
        style={{ borderColor: INK, color: INK, background: PAPER }}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <ul
          className="mt-2 w-60 overflow-hidden rounded-2xl border py-1.5 shadow-lg"
          style={{ borderColor: INK, background: PAPER }}
        >
          {spots.map(([key, s]) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onHover(null);
                  onOpen(key);
                }}
                onMouseEnter={() => onHover(key)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(key)}
                onBlur={() => onHover(null)}
                className="block w-full px-4 py-1.5 text-left transition-colors hover:bg-black/5 focus:bg-black/5 focus:outline-none"
              >
                <span className="block text-lg font-bold leading-tight" style={{ color: INK }}>{s.tag}</span>
                {(byScene[key].short ?? byScene[key].title) !== s.tag && (
                  <span className="block text-sm leading-tight opacity-70" style={{ color: INK }}>{byScene[key].short ?? byScene[key].title}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Text with a paper-coloured halo so it stays legible over ink and wash.
const halo = { paintOrder: 'stroke', stroke: PAPER, strokeWidth: 5, strokeLinejoin: 'round' };

export default function LeadershipMap({ items }) {
  const scroller = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const byScene = Object.fromEntries(items.map((i) => [i.scene, i]));
  const close = useCallback(() => setOpenKey(null), []);
  const spots = Object.entries(SPOTS).filter(([key]) => byScene[key]);

  // On phones the map is wider than the screen and pans sideways; start in the middle.
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  return (
    <>
      {/* Laptops: as wide as fits with the heading on one screen (capped at 72rem).
          Phones: a taller strip you pan sideways, since the full map would be tiny. */}
      <div
        className="relative md:mx-auto md:w-[var(--map-w)]"
        style={{ '--map-w': `min(calc(100% - 3rem), 72rem, calc((100svh - 16rem) * ${CROP.w / CROP.h}))` }}
      >
      <MapMenu spots={spots} byScene={byScene} onOpen={setOpenKey} onHover={setHovered} />
      <div
        ref={scroller}
        className="w-full overflow-x-auto scrollbar-none overscroll-x-contain md:overflow-hidden md:rounded-3xl md:border md:shadow-md"
        style={{ borderColor: '#d9d0bf' }}
      >
        <div className="relative h-[55svh] max-h-[30rem] md:h-auto md:max-h-none md:w-full dark:brightness-90" style={{ aspectRatio: `${CROP.w} / ${CROP.h}` }}>
        <picture>
          <source srcSet="/about/landscape-full.webp" type="image/webp" />
          <img
            src="/about/landscape-full.jpg"
            alt="Ink-and-watercolour landscape with a plane, a church, a campus, a robotics arena, a frisbee field, a radio mast and a riverside picnic"
            width={CROP.w}
            height={CROP.h}
            loading="lazy"
            className="absolute inset-0 block h-full w-full select-none"
            draggable={false}
          />
        </picture>

        <svg viewBox={`${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}`} className="absolute inset-0 h-full w-full" fill="none" stroke={INK} strokeLinecap="round">
          <defs>
            <filter id="lm-wobble">
              <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" />
              <feDisplacementMap in="SourceGraphic" scale="2.5" />
            </filter>
            {/* Gentler wobble for the small drawings, so fine lines stay crisp */}
            <filter id="lm-wobble-fine">
              <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" />
              <feDisplacementMap in="SourceGraphic" scale="1.5" />
            </filter>
            <marker id="lm-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M1 1 L8 5 L1 9" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
            </marker>
            <style>{SKETCH_CSS}</style>
          </defs>

          {/* Scenery inked over the painting; always visible, not dimmed like the labels */}
          <g filter="url(#lm-wobble-fine)" strokeLinejoin="round" pointerEvents="none">
            {spots.map(([key, s]) => s.sketch && <Sketch key={key} {...s.sketch} />)}
          </g>

          {spots.map(([key, s]) => {
            const item = byScene[key];
            const active = hovered === key;
            const { cx, cy, rx, ry } = s.target;
            const ring = active ? RUST : INK;
            const open = () => setOpenKey(key);
            return (
              <g
                key={key}
                role="button"
                tabIndex={0}
                aria-label={`${item.title}: view details`}
                onClick={open}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open())}
                onMouseEnter={() => setHovered(key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(key)}
                onBlur={() => setHovered(null)}
                className="cursor-pointer focus:outline-none"
                style={{ opacity: active ? 1 : 0.62, transition: 'opacity 0.25s ease' }}
              >
                {/* Generous invisible hit area over the feature */}
                <ellipse cx={cx} cy={cy} rx={rx + 10} ry={ry + 10} fill="transparent" stroke="none" />

                <g filter="url(#lm-wobble)">
                  {active && <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={RUST} fillOpacity="0.1" stroke="none" />}
                  {s.kind === 'arc' ? (
                    <path
                      d={`M${cx - rx} ${cy + 6} C${cx - rx * 0.8} ${cy - ry * 1.5} ${cx + rx * 0.8} ${cy - ry * 1.5} ${cx + rx} ${cy + 6}`}
                      stroke={ring}
                      strokeWidth={active ? 1.8 : 1.3}
                      strokeDasharray="1 6"
                    />
                  ) : (
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx={rx}
                      ry={ry}
                      stroke={ring}
                      strokeWidth={active ? 1.8 : 1.2}
                      strokeDasharray={s.kind === 'dotted' ? '1 5' : '6 5'}
                      style={{ transition: 'stroke 0.25s ease' }}
                    />
                  )}
                  {s.kind === 'dotted' && <circle cx={cx} cy={cy} r={3} fill={ring} stroke="none" />}
                  {s.arrow && <path d={s.arrow} strokeWidth="1.2" markerEnd="url(#lm-head)" />}
                  {s.pin && <SketchPin {...s.pin} color={active ? RUST : INK} />}
                </g>

                <text
                  x={s.label.x}
                  y={s.label.y}
                  textAnchor={s.label.anchor}
                  fill={active ? RUST : INK}
                  stroke="none"
                  fontFamily={HAND}
                  fontWeight="700"
                  fontSize="22"
                  letterSpacing="1.5"
                  style={{ ...halo, transition: 'fill 0.25s ease' }}
                >
                  {s.tag.toUpperCase()}
                </text>
                <text
                  x={s.label.x}
                  y={s.label.y + 17}
                  textAnchor={s.label.anchor}
                  fill={INK}
                  stroke="none"
                  fontFamily={HAND}
                  fontWeight="500"
                  fontSize="16"
                  style={{ ...halo, opacity: active ? 1 : 0, transition: 'opacity 0.25s ease' }}
                >
                  {item.short ?? item.title}
                  {item.dates && <tspan dx="12">{item.dates}</tspan>}
                </text>
              </g>
            );
          })}
        </svg>
        </div>
      </div>
      </div>

      <LeadershipDetail item={openKey ? byScene[openKey] : null} onClose={close} />
    </>
  );
}

// Steam drifts up off the mug and the mast's signal pulses outward, unless motion is reduced.
const SKETCH_CSS = `
  .lm-steam { animation: lm-steam 3.2s ease-in-out infinite; transform-box: fill-box; transform-origin: bottom; }
  .lm-steam + .lm-steam { animation-delay: -1.6s; }
  .lm-wave { animation: lm-wave 2.4s ease-in-out infinite; }
  .lm-wave-2 { animation-delay: 0.4s; }
  @keyframes lm-steam { 0%, 100% { opacity: 0.25; transform: translateY(1px); } 50% { opacity: 0.9; transform: translateY(-2px); } }
  @keyframes lm-wave { 0%, 100% { opacity: 0.2; } 40% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .lm-steam, .lm-wave { animation: none; } }
`;

// Small ink drawings in the painting's style. (x, y) is where the drawing meets the ground.
function Sketch({ type, x, y }) {
  if (type === 'mast') {
    return (
      <g transform={`translate(${x} ${y})`} strokeWidth="1.1">
        <path d="M-9 1 C-4 -1 4 -1 9 1" strokeWidth="0.9" />
        <path d="M-6 0 L0 -34 L6 0" />
        <path
          d="M-4.6 -8 L3.1 -17.5 M4.6 -8 L-3.1 -17.5 M-3.1 -17.5 L1.6 -26 M3.1 -17.5 L-1.6 -26 M-4.6 -8 H4.6 M-3.1 -17.5 H3.1 M-1.6 -26 H1.6"
          strokeWidth="0.8"
        />
        <circle cx="0" cy="-36" r="2.2" fill={RUST} stroke="none" />
        <path className="lm-wave" d="M5 -42 A7 7 0 0 1 5 -30 M-5 -42 A7 7 0 0 0 -5 -30" strokeWidth="1" />
        <path className="lm-wave lm-wave-2" d="M9 -46 A12 12 0 0 1 9 -26 M-9 -46 A12 12 0 0 0 -9 -26" strokeWidth="1" />
      </g>
    );
  }
  // A little runner on the grass with a dashed trail behind.
  if (type === 'runner') {
    return (
      <g transform={`translate(${x} ${y}) scale(1.6)`} strokeWidth="0.9">
        <path d="M-12 1 C-22 3 -30 -1 -42 3" strokeWidth="0.9" strokeDasharray="2 3" />
        <circle cx="1" cy="-20" r="2.6" fill={RUST} stroke="none" />
        <path d="M0.5 -16.5 L-1 -9" />
        <path d="M-1 -9 L4 -5 L2.5 0 M-1 -9 L-5 -5 L-9.5 -6" />
        <path d="M0 -15 L4 -12 L6.5 -14.5 M0 -15 L-4 -13 L-6 -10" strokeWidth="1" />
      </g>
    );
  }
  // A checked picnic blanket by the river with a latte on it.
  return (
    <g transform={`translate(${x} ${y})`} strokeWidth="1">
      <path d="M-28 6 L14 6 L26 -6 L-14 -6 Z" fill={RUST} fillOpacity="0.35" />
      <path d="M-14 6 L-2 -6 M0 6 L12 -6 M-21 0 L20 0" strokeWidth="0.7" strokeOpacity="0.7" />
      <g transform="translate(2 -2)">
        <path d="M-5 -12 L-5 -2 Q-5 1 -2 1 L2 1 Q5 1 5 -2 L5 -12" fill={PAPER} />
        <ellipse cx="0" cy="-12" rx="5" ry="1.6" fill="#8B5A3C" />
        <path d="M5 -9.5 C9 -9.5 9 -3.5 5 -3.5" />
        <path className="lm-steam" d="M-1.5 -15 C-4 -18 1 -20 -1.5 -24" strokeWidth="0.9" />
        <path className="lm-steam" d="M2 -15 C-0.5 -18 4.5 -20 2 -24" strokeWidth="0.9" />
      </g>
    </g>
  );
}

// Hand-sketched pin-drop whose tip touches (x, y).
function SketchPin({ x, y, color }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={color} strokeWidth="1.3">
      <path d="M0 0 C-2 -6 -8 -11 -8 -17 A8 8 0 0 1 8 -17 C8 -11 2 -6 0 0 Z" fill={PAPER} />
      <circle cx="0" cy="-17" r="2.6" fill={color} stroke="none" />
    </g>
  );
}
