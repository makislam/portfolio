import React from 'react';

// Line drawings of the coffee gear, on a 48 x 48 grid, drawn in currentColor.

function Svg({ className, children }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

// Breville Bambino Plus: a slim upright box with a portafilter, steam wand and milk jug.
export function EspressoMachineIcon({ className }) {
  return (
    <Svg className={className}>
      <rect x="11" y="6" width="22" height="36" rx="3" />
      <path d="M11 13h22" />
      <circle cx="17" cy="9.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="22" cy="9.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="27" cy="9.5" r="1" fill="currentColor" stroke="none" />
      {/* group head and portafilter */}
      <path d="M16 18h10v3a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z" />
      <path d="M26 20h9" strokeWidth="2.2" />
      {/* cup on the drip tray */}
      <path d="M18 31h6v4a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z" />
      <path d="M11 38h22" />
      {/* steam wand into the jug */}
      <path d="M33 15c3 0 4 2 4 5v10" />
      <path d="M34 30h7l-1 9a2 2 0 0 1-2 2h-1.5a2 2 0 0 1-2-2z" />
    </Svg>
  );
}

// Fellow Opus 2: a cone hopper on a round body, with the grounds cup in front.
export function GrinderIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M16 5h16l-3 9H19z" />
      <path d="M17 14h14v3H17z" />
      <path d="M15 17h18v19a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z" />
      <circle cx="24" cy="23" r="2.5" />
      <path d="M19 30h10v5a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z" />
      <path d="M13 42h22" />
    </Svg>
  );
}

// Normcore: the tamper, with a distribution tool beside it.
export function TamperIcon({ className }) {
  return (
    <Svg className={className}>
      <path d="M21 8a5 5 0 0 1 10 0v4a5 5 0 0 1-2 4v8h-6v-8a5 5 0 0 1-2-4z" />
      <path d="M18 24h16v4H18z" />
      <path d="M16 28h20v6a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2z" />
      <path d="M12 41h28" />
      <path d="M10 22v19M7 25l3-3 3 3" />
    </Svg>
  );
}
