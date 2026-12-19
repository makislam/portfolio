import React, { useRef } from 'react';
import { ArrowRight } from 'lucide-react';

// The invitation to play the latte simulator: a button with the game's logo and a holographic
// foil that stays faint at rest and catches the light on hover, shifting with the pointer.
// The foil styles live in index.css (.holo-*).
export default function LatteInvite({ eyebrow = 'Mini game', title, subtitle, onClick, logo }) {
  const ref = useRef(null);

  const onMove = (e) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onPointerMove={onMove}
      className="holo-card group/play mt-7 w-full flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#D98A6C] via-accent to-[#A9573F] px-4 py-4 text-left text-ivory-light shadow-lg shadow-accent/30 hover:shadow-xl hover:shadow-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
    >
      <span aria-hidden="true" className="holo-glint" />
      {logo ?? <LatteLogo />}
      <span className="relative z-[2] flex-1 min-w-0 [text-shadow:0_1px_3px_rgba(60,25,10,0.35)]">
        <span className="block text-[0.7rem] font-medium uppercase tracking-[0.25em] opacity-75">{eyebrow}</span>
        <span className="block mt-0.5 text-lg font-medium leading-tight">{title}</span>
        <span className="block text-sm opacity-85">{subtitle}</span>
      </span>
      <ArrowRight className="relative z-[2] h-5 w-5 flex-shrink-0 transition-transform group-hover/play:translate-x-1" />
    </button>
  );
}

// App-icon style logo: a latte from above with a rosetta, inside a rotating foil ring.
function LatteLogo() {
  return (
    <span aria-hidden="true" className="holo-ring relative z-[2] flex-shrink-0 rounded-[1.1rem] p-[2px] shadow-md">
      <span className="flex h-14 w-14 items-center justify-center rounded-[1rem] bg-gradient-to-br from-[#4A2C1D] to-[#1E120C]">
        <svg viewBox="0 0 48 48" className="h-12 w-12">
          {/* saucer, handle and cup */}
          <circle cx="23" cy="25" r="19" fill="#EDE6DA" opacity="0.18" />
          <rect x="36" y="22" width="9" height="6" rx="3" fill="#F4EFE6" />
          <circle cx="23" cy="25" r="14.5" fill="#F4EFE6" />
          <circle cx="23" cy="25" r="12.3" fill="#B87943" />
          <circle cx="23" cy="25" r="12.3" fill="url(#ll-crema)" />
          {/* rosetta: stacked leaves pulled through by a line */}
          <g fill="#FBF6EE">
            <path d="M23 15.5c4.2 0 6.6 2.2 6.6 4.4 0 1.2-1 1.9-2.2 1.9-1.6 0-2.6-1.1-4.4-1.1s-2.8 1.1-4.4 1.1c-1.2 0-2.2-.7-2.2-1.9 0-2.2 2.4-4.4 6.6-4.4z" />
            <path d="M23 21c4.6 0 7.4 1.9 7.4 4 0 1.3-1.2 2-2.5 2-1.8 0-3-1.1-4.9-1.1s-3.1 1.1-4.9 1.1c-1.3 0-2.5-.7-2.5-2 0-2.1 2.8-4 7.4-4z" />
            <path d="M23 26.8c3.8 0 6.2 1.6 6.2 3.4 0 1.1-.9 1.7-2 1.7-1.6 0-2.6-.9-4.2-.9s-2.6.9-4.2.9c-1.1 0-2-.6-2-1.7 0-1.8 2.4-3.4 6.2-3.4z" />
            <ellipse cx="23" cy="14.6" rx="2.1" ry="1.6" />
          </g>
          <path d="M23 13.5v20.5" stroke="#FBF6EE" strokeWidth="0.9" strokeLinecap="round" />
          {/* sparkle */}
          <path className="holo-sparkle" d="M40 6.5l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#FFF6DA" />
          <defs>
            <radialGradient id="ll-crema" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.75" stopColor="#B87943" stopOpacity="0" />
              <stop offset="1" stopColor="#7A4A26" stopOpacity="0.8" />
            </radialGradient>
          </defs>
        </svg>
      </span>
    </span>
  );
}

// App-icon style logo for the invite button: a fader bank with coloured EQ caps.
export function MixerLogo() {
  return (
    <span aria-hidden="true" className="holo-ring relative z-[2] flex-shrink-0 rounded-[1.1rem] p-[2px] shadow-md">
      <span className="flex h-14 w-14 items-center justify-center rounded-[1rem] bg-gradient-to-br from-[#33363c] to-[#121315]">
        <svg viewBox="0 0 48 48" className="h-12 w-12">
          {[
            [12, 20, '#3b82f6'],
            [24, 30, '#22c55e'],
            [36, 16, '#ef4444'],
          ].map(([x, capY, c]) => (
            <g key={x}>
              <circle cx={x} cy="9" r="4.2" fill={c} stroke="#0b0b0c" strokeWidth="1.2" />
              <line x1={x} y1="9" x2={x} y2="5.4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
              <rect x={x - 1} y="17" width="2" height="26" rx="1" fill="#050506" />
              <rect x={x - 4.5} y={capY} width="9" height="7" rx="1.2" fill="#d4d4d8" />
              <rect x={x - 3.5} y={capY + 3} width="7" height="1" fill="#27272a" />
            </g>
          ))}
          <path className="holo-sparkle" d="M42 37l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#FFF6DA" />
        </svg>
      </span>
    </span>
  );
}
