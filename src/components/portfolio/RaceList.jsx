import React, { useId, useState } from 'react';

// Races with a drawn finisher medal, the course line and its elevation profile.
export default function RaceList({ races, strava }) {
  return (
    <div className="mt-7">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.25em] text-cloud dark:text-cloud">Races</p>
        {strava && (
          <a
            href={strava}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Strava profile"
            title="Strava profile"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FC4C02] text-white shadow-sm transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC4C02] focus-visible:ring-offset-2"
          >
            <StravaIcon className="h-[18px] w-[18px]" />
          </a>
        )}
      </div>
      <ul className="space-y-3">
        {races.map((race) => (
          <li
            key={`${race.name}-${race.year}`}
            className="rounded-2xl border border-ivory-dark dark:border-slate-800 bg-ivory dark:bg-slate-800/60 p-3"
          >
            <div className="flex items-center gap-3">
              <RaceMedal kind={race.medal} className="h-14 w-10 flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[0.95rem] font-medium leading-tight text-slate-900 dark:text-ivory-light">{race.name}</p>
                <p className="mt-1 text-sm leading-snug text-cloud-dark dark:text-cloud-light">
                  {[race.year, race.distance, race.place].filter(Boolean).join(' · ')}
                </p>
              </div>
              {race.time && (
                <span className="text-lg font-light tabular-nums text-slate-900 dark:text-ivory-light">{race.time}</span>
              )}
            </div>
            {race.course && <Course course={race.course} km={race.km} label={race.name} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StravaIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
    </svg>
  );
}

// One panel: the course on a muted street map, coloured from low (blue) to high (orange) ground,
// with its elevation profile attached underneath. Hovering the profile moves a marker along the
// route. Distances are spread over the official race distance, since the traced line is approximate.
const LOW = [59, 130, 246];
const HIGH = [234, 88, 12];
const mix = (t) => `rgb(${LOW.map((c, i) => Math.round(c + (HIGH[i] - c) * t)).join(' ')})`;

function project([lat, lon], { z, x0, y0 }) {
  const s = 256 * 2 ** z;
  const x = ((lon + 180) / 360) * s;
  const r = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * s;
  return [x - x0, y - y0];
}

function Course({ course, km, label }) {
  const gradId = useId();
  const [hover, setHover] = useState(null);
  const { track, gain, max, map } = course;
  const end = track[track.length - 1][2];
  const total = km ?? end;
  const lo = Math.min(...track.map((p) => p[3]));
  const hi = Math.max(...track.map((p) => p[3]));
  const shade = (e) => (hi - lo < 1 ? 0.15 : (e - lo) / (hi - lo));
  const pts = track.map((p) => project(p, map));

  // Elevation, on a shared 0 to 110 m scale so a flat course reads as flat next to a hilly one.
  const W = map.w;
  const H = 90;
  const top = Math.max(110, max);
  const ep = track.map(([, , d, e]) => [(d / end) * W, H - (e / top) * (H - 10)]);
  const line = ep.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const f = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    let i = 0;
    while (i < track.length - 1 && track[i][2] / end < f) i++;
    setHover(i);
  };
  const h = hover === null ? null : track[hover];

  return (
    <figure className="mt-3 overflow-hidden rounded-xl border border-ivory-dark dark:border-slate-700 bg-ivory-light dark:bg-slate-900">
      <div className="relative" style={{ aspectRatio: `${map.w} / ${map.h}` }}>
        <img
          src={map.src}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover grayscale-[0.75] opacity-70 dark:opacity-40 dark:invert dark:hue-rotate-180"
        />
        <svg viewBox={`0 0 ${map.w} ${map.h}`} role="img" aria-label={`Course map for ${label}`} className="absolute inset-0 h-full w-full">
          <path
            d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')}
            fill="none"
            stroke="white"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.9"
          />
          {pts.slice(1).map(([x, y], i) => (
            <line
              key={i}
              x1={pts[i][0]}
              y1={pts[i][1]}
              x2={x}
              y2={y}
              stroke={mix(shade((track[i][3] + track[i + 1][3]) / 2))}
              strokeWidth="5"
              strokeLinecap="round"
            />
          ))}
          <Marker at={pts[0]} label="Start" fill="#16a34a" />
          {Math.hypot(pts.at(-1)[0] - pts[0][0], pts.at(-1)[1] - pts[0][1]) > 14 && <Marker at={pts.at(-1)} label="Finish" fill="#111827" />}
          {h && <circle cx={pts[hover][0]} cy={pts[hover][1]} r="8" fill="white" stroke="#111827" strokeWidth="3" />}
        </svg>
        <span className="absolute bottom-1 right-1.5 rounded bg-white/70 px-1 text-[9px] leading-tight text-slate-600">© OpenStreetMap</span>
        <span className="absolute left-2 top-2 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm">
          {h ? `${((h[2] / end) * total).toFixed(1)} km · ${Math.round(h[3])} m` : `↑ ${gain} m · high point ${max} m`}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Elevation profile for ${label}: about ${gain} metres of climbing, highest point ${max} metres`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        className="block h-16 w-full cursor-crosshair touch-none"
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={mix(1)} stopOpacity="0.45" />
            <stop offset="1" stopColor={mix(0)} stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${gradId})`} />
        <path d={line} fill="none" stroke={mix(0.7)} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {h && <line x1={ep[hover][0]} x2={ep[hover][0]} y1="0" y2={H} stroke="#111827" strokeOpacity="0.5" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      <figcaption className="flex justify-between px-2.5 pb-1.5 text-[11px] tabular-nums text-cloud-dark dark:text-cloud-light">
        <span>0 km</span>
        <span>{total} km</span>
      </figcaption>
    </figure>
  );
}

function Marker({ at: [x, y], label, fill }) {
  return (
    <g>
      <circle cx={x} cy={y} r="9" fill={fill} stroke="white" strokeWidth="3" />
      <title>{label}</title>
    </g>
  );
}

// Small drawings of each finisher medal, colours taken from the race photos.
const RACE_MEDALS = {
  // Cambridge Half 2024: light blue ribbon, round silver medal with an orange and teal sunrise.
  cambridge: { ribbon: ['#5BB8E8', '#5BB8E8'], shape: 'round', metal: ['#F4F5F7', '#A8AEB6'], art: 'sunrise' },
  // SF Half 2025: blue ribbon, tall gold medal with the red Golden Gate Bridge.
  sf: { ribbon: ['#1F5FAE', '#C8323C'], shape: 'arch', metal: ['#F6D768', '#B68A1E'], art: 'bridge' },
  // Fools Dual 2026: lime and blue ribbon.
  fools: { ribbon: ['#8CC63F', '#1C8AD8'], shape: 'round', metal: ['#E9EEF2', '#8E9AA6'], art: 'wave' },
  toronto: { ribbon: ['#D7263D', '#1B3A6B'], shape: 'round', metal: ['#E6E8EB', '#9AA1AA'], art: 'skyline' },
  ua: { ribbon: ['#1D1D1F', '#C8102E'], shape: 'round', metal: ['#DADDE1', '#7D848C'], art: 'ten' },
};

function RaceMedal({ kind, className }) {
  const m = RACE_MEDALS[kind] ?? RACE_MEDALS.ua;
  const id = useId();
  return (
    <svg viewBox="0 0 40 56" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.metal[0]} />
          <stop offset="1" stopColor={m.metal[1]} />
        </linearGradient>
      </defs>
      {/* V-shaped ribbon */}
      <path d="M8 0 H17 L23 22 H16 Z" fill={m.ribbon[0]} />
      <path d="M32 0 H23 L17 22 H24 Z" fill={m.ribbon[1]} />
      <path d="M32 0 H23 L17 22 H24 Z" fill="black" fillOpacity="0.12" />
      {m.shape === 'arch' ? (
        <path d="M9 52 V30 A11 11 0 0 1 31 30 V52 Z" fill={`url(#${id}-m)`} stroke={m.metal[1]} strokeWidth="1" />
      ) : (
        <circle cx="20" cy="37" r="14" fill={`url(#${id}-m)`} stroke={m.metal[1]} strokeWidth="1" />
      )}
      <MedalArt art={m.art} />
    </svg>
  );
}

function MedalArt({ art }) {
  switch (art) {
    case 'bridge':
      return (
        <g stroke="#C0392B" strokeWidth="1.4" fill="none" strokeLinecap="round">
          <path d="M14 48 V29 M26 48 V29" strokeWidth="2" />
          <path d="M10 33 Q14 30 14 29 Q20 42 26 29 Q26 30 30 33" strokeWidth="0.9" />
          <path d="M10 42 H30" strokeWidth="1.2" />
          <path d="M11 47 Q20 45 29 47" stroke="#2E6FB7" strokeWidth="1.2" />
        </g>
      );
    case 'sunrise':
      return (
        <g>
          <circle cx="20" cy="37" r="9.5" fill="white" />
          <path d="M12 39 A8 8 0 0 1 28 39 Z" fill="#F39237" />
          <path d="M11 39 L16 34 L19 37 L23 32 L29 39 Z" fill="#1E7F8C" />
          <path d="M12 41.5 H28" stroke="#2D3E50" strokeWidth="1.2" />
        </g>
      );
    case 'wave':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M10 39 Q15 34 20 39 T30 39" stroke="#1C8AD8" strokeWidth="2" />
          <path d="M11 43.5 Q15.5 39.5 20 43.5 T29 43.5" stroke="#8CC63F" strokeWidth="1.6" />
          <circle cx="24" cy="31" r="2.2" fill="#F2B632" />
        </g>
      );
    case 'skyline':
      return (
        <g fill="#1B3A6B">
          <rect x="12" y="36" width="3" height="8" />
          <rect x="16" y="33" width="3" height="11" />
          <path d="M21.2 44 V30 L22 24 L22.8 30 V44 Z" />
          <circle cx="22" cy="31" r="1.4" />
          <rect x="24.5" y="35" width="3" height="9" />
          <path d="M10 45 H30" stroke="#D7263D" strokeWidth="1.2" />
        </g>
      );
    default:
      return (
        <text x="20" y="41" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1D1D1F" fontFamily="system-ui, sans-serif">
          10K
        </text>
      );
  }
}
