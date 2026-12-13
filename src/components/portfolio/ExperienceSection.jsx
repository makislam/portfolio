import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChartGantt, List, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import { experiences, education } from '@/data/experience';

const ease = [0.22, 1, 0.36, 1];

// 'YYYY-MM' -> months since year 0, so ranges are plain subtraction.
const toMonths = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
};

const now = new Date();
const NOW_MONTHS = now.getFullYear() * 12 + now.getMonth();
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];

function Logo({ src, alt, size = 'md' }) {
  const box = { sm: 'w-7 h-7', md: 'w-9 h-9', lg: 'w-12 h-12' }[size];
  return (
    <div className={cn(box, 'flex-shrink-0 rounded-md bg-white flex items-center justify-center overflow-hidden ring-1 ring-ivory-dark dark:ring-slate-700')}>
      <img src={src} alt={alt} className="w-[82%] h-[82%] object-contain" loading="lazy" />
    </div>
  );
}

function TypeTag({ children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent dark:text-accent-muted',
        className
      )}
    >
      {children}
    </span>
  );
}

function Meta({ experience, className }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-cloud-dark dark:text-cloud-light', className)}>
      <span>{experience.type}</span>
      <span aria-hidden="true">·</span>
      <span>{experience.period}</span>
      <span aria-hidden="true">·</span>
      <span className="inline-flex items-center gap-1">
        <MapPin className="w-3 h-3" />
        {experience.location}
      </span>
    </p>
  );
}

/* ---------- View switch ---------- */

function ViewSwitch({ view, onChange }) {
  const options = [
    { value: 'timeline', label: 'Timeline', Icon: ChartGantt },
    { value: 'list', label: 'List', Icon: List },
  ];
  return (
    <div
      role="tablist"
      aria-label="Experience view"
      className="inline-flex items-center rounded-full border border-ivory-dark bg-ivory-light p-1 dark:border-slate-700 dark:bg-slate-800"
    >
      {options.map(({ value, label, Icon }) => {
        const active = view === value;
        return (
          <button
            key={value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(value)}
            className={cn(
              'relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition-colors',
              active
                ? 'text-slate-900 dark:text-ivory-light'
                : 'text-cloud-dark hover:text-slate-900 dark:text-cloud-light dark:hover:text-ivory-light'
            )}
          >
            {active && (
              <motion.span
                layoutId="experience-view"
                className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-ivory-dark dark:bg-slate-700 dark:ring-slate-600"
                transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
              />
            )}
            <Icon className="relative w-4 h-4" />
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- List view ---------- */

function RoleRow({ experience, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'group relative w-full text-left rounded-lg border px-4 py-3 transition-colors',
        selected
          ? 'border-accent/50 bg-accent/[0.07] dark:bg-accent/10'
          : 'border-ivory-dark bg-ivory-light hover:border-cloud-light dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'
      )}
    >
      {selected && (
        <span className="absolute -left-4 top-1/2 hidden h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-accent lg:block" />
      )}
      <div className="flex items-center gap-3.5">
        <Logo src={experience.logo} alt={experience.company} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] text-slate-900 dark:text-ivory-light">
            <span className="font-medium">{experience.company}</span>
            <span className="text-cloud-dark dark:text-cloud-light">, {experience.role}</span>
          </p>
          <Meta experience={experience} className="mt-0.5" />
        </div>
        <TypeTag className="hidden sm:inline-flex">{experience.type}</TypeTag>
      </div>
    </button>
  );
}

function RoleBody({ experience }) {
  return (
    <div className="space-y-5 text-[15px] leading-relaxed text-slate-800 dark:text-ivory-dark">
      {experience.team && (
        <div>
          <h4 className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-cloud-dark dark:text-cloud-light">Team</h4>
          <p>{experience.team}</p>
        </div>
      )}
      {experience.highlights?.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-cloud-dark dark:text-cloud-light">What I did</h4>
          <ul className="space-y-2">
            {experience.highlights.map((h) => (
              <li key={h} className="relative pl-4">
                <span className="absolute left-0 top-[0.65em] h-1 w-1 rounded-full bg-accent" />
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}
      {experience.skills?.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-cloud-dark dark:text-cloud-light">Skills & tools</h4>
          <div className="flex flex-wrap gap-1.5">
            {experience.skills.map((s) => (
              <span
                key={s}
                className="rounded-md border border-ivory-dark bg-ivory px-2 py-0.5 text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-700/60 dark:text-ivory-dark"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function RolePanel({ experience }) {
  return (
    <article className="overflow-hidden rounded-xl border border-ivory-dark border-t-[3px] border-t-accent bg-ivory-light shadow-sm dark:border-slate-700 dark:border-t-accent dark:bg-slate-800">
      <header className="flex items-start gap-4 border-b border-ivory-dark bg-ivory/70 px-6 py-5 dark:border-slate-700 dark:bg-slate-900/40">
        <Logo src={experience.logo} alt={experience.company} size="lg" />
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-2xl text-slate-900 dark:text-ivory-light">{experience.company}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="text-sm text-slate-800 dark:text-ivory-dark">{experience.role}</p>
            <TypeTag>{experience.type}</TypeTag>
          </div>
          <Meta experience={experience} className="mt-1.5" />
        </div>
        <a
          href={experience.website}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${experience.company} website`}
          className="rounded-full p-1.5 text-cloud-dark transition-colors hover:bg-ivory-dark hover:text-accent dark:text-cloud-light dark:hover:bg-slate-700"
        >
          <ArrowUpRight className="w-4 h-4" />
        </a>
      </header>
      <div className="px-6 py-5">
        <RoleBody experience={experience} />
      </div>
    </article>
  );
}

function EducationCard() {
  return (
    <a
      href={education.website}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-4 rounded-xl bg-accent px-6 py-5 text-white transition-colors hover:bg-[#c06d52]"
    >
      <div className="min-w-0 flex-1">
        <p className="font-serif text-xl">{education.school}</p>
        <p className="mt-0.5 text-sm text-white/90">{education.degree}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/80">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {education.location}
          </span>
          <span>{education.period}</span>
          <span className="font-semibold text-white">{education.gpa}</span>
        </p>
      </div>
      <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-white p-1">
        <img src={education.logo} alt="" className="h-full w-full object-contain" />
      </div>
    </a>
  );
}

function ListView({ selectedId, onSelect }) {
  const selected = experiences.find((e) => e.id === selectedId) ?? experiences[0];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <div className="mb-4 flex items-baseline justify-between">
          <h3 className="font-serif text-lg text-slate-900 dark:text-ivory-light">Roles</h3>
          <span className="text-sm tabular-nums text-cloud-dark dark:text-cloud-light">{experiences.length}</span>
        </div>
        <div className="space-y-2.5">
          {experiences.map((exp) => (
            <div key={exp.id}>
              <RoleRow experience={exp} selected={exp.id === selected.id} onSelect={() => onSelect(exp.id)} />
              {/* Phones and tablets: details open under the row */}
              <AnimatePresence initial={false}>
                {exp.id === selected.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease }}
                    className="overflow-hidden lg:hidden"
                  >
                    <div className="px-1 pb-3 pt-4">
                      <a
                        href={exp.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-4 inline-flex items-center gap-1 text-sm text-accent hover:underline"
                      >
                        {exp.company} website <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                      <RoleBody experience={exp} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
        <div className="mt-8 lg:hidden">
          <EducationCard />
        </div>
      </div>

      <div className="hidden lg:block">
        <div className="sticky top-24 space-y-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease }}
            >
              <RolePanel experience={selected} />
            </motion.div>
          </AnimatePresence>
          <EducationCard />
        </div>
      </div>
    </div>
  );
}

/* ---------- Timeline view ---------- */

const LANES = [
  { key: 'industry', label: 'Industry' },
  { key: 'research', label: 'Research' },
  { key: 'startup', label: 'Startup' },
];
const LABEL_COL = 104; // px, lane names
const CARD_MIN = 228; // px, short terms still need room for their text
const ROW_H = 72; // px per packed row
const GAP = 8;

// Greedy interval packing: each card goes in the first row where it does not overlap.
// A card that would run past the end of the axis is shifted left; its duration bar keeps the true start.
function packLane(items, x, trackW) {
  const rows = [];
  return items
    .slice()
    .sort((a, b) => toMonths(a.start) - toMonths(b.start))
    .map((item) => {
      const start = x(toMonths(item.start));
      const right = x(item.end ? toMonths(item.end) + 1 : NOW_MONTHS + 1);
      const width = Math.max(right - start, CARD_MIN);
      const left = Math.max(0, Math.min(start, trackW - width));
      let row = rows.findIndex((end) => left >= end + GAP);
      if (row === -1) {
        row = rows.length;
        rows.push(0);
      }
      rows[row] = left + width;
      return { item, left, width, barLeft: start - left, span: right - start, row };
    });
}

function TimelineCard({ placed, onOpen }) {
  const { item, left, width, barLeft, span, row } = placed;
  const current = item.end === null;
  return (
    <button
      onClick={() => onOpen(item.id)}
      title={`${item.company}, ${item.role} (${item.period})`}
      style={{ left, width, top: row * ROW_H + 8 }}
      className="group absolute h-[60px] overflow-hidden rounded-lg border border-ivory-dark bg-ivory-light text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:border-accent/60 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-accent/60"
    >
      <div className="flex h-full items-center gap-2.5 px-3">
        <Logo src={item.logo} alt="" size="sm" />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium leading-tight text-slate-900 group-hover:text-accent dark:text-ivory-light">
            {item.company}
          </p>
          <p className="truncate text-[11.5px] leading-tight text-slate-700 dark:text-ivory-dark">{item.role}</p>
          <p className="mt-0.5 truncate text-[10.5px] leading-tight text-cloud-dark dark:text-cloud-light">{item.period}</p>
        </div>
      </div>
      {/* True length of the role; the card itself can be wider than this */}
      <span
        className={cn(
          'absolute bottom-0 h-[3px]',
          current ? 'bg-gradient-to-r from-accent via-accent to-accent/20' : 'bg-accent/80'
        )}
        style={{ left: barLeft, width: Math.min(span, width - barLeft) }}
      />
    </button>
  );
}

function TimelineView({ onOpen }) {
  const wrapRef = useRef(null);
  const [wrapWidth, setWrapWidth] = useState(1100);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWrapWidth(entry.contentRect.width));
    ro.observe(el);
    // On narrow screens the axis scrolls; open on the most recent roles.
    el.scrollLeft = el.scrollWidth;
    return () => ro.disconnect();
  }, []);

  const startM = toMonths(education.start);
  const endM = toMonths(education.end) + 1;
  const months = endM - startM;
  // Fill the container on wide screens; scroll sideways below about 1000px.
  const monthW = Math.max(16, (wrapWidth - LABEL_COL) / months);
  const trackW = months * monthW;
  const x = (m) => (m - startM) * monthW;

  const lanes = useMemo(
    () =>
      LANES.map((lane) => {
        const placed = packLane(experiences.filter((e) => e.lane === lane.key), x, trackW);
        const rows = Math.max(1, ...placed.map((p) => p.row + 1));
        return { ...lane, placed, height: rows * ROW_H + 16 };
      }),
    // x and trackW follow from monthW and startM
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthW, startM]
  );

  const ticks = [];
  for (let m = startM; m <= endM; m++) {
    const mi = ((m % 12) + 12) % 12;
    if (mi === 0 || mi === 4 || mi === 8) ticks.push({ m, mi, year: Math.floor(m / 12) });
  }
  const nowX = x(NOW_MONTHS + now.getDate() / 31);
  const showNow = NOW_MONTHS >= startM && NOW_MONTHS < endM;

  return (
    <div ref={wrapRef} className="overflow-x-auto pb-2">
      <div className="relative" style={{ width: trackW + LABEL_COL }}>
        {/* Axis */}
        <div className="relative h-14" style={{ marginLeft: LABEL_COL }}>
          {ticks.map(({ m, mi, year }) => (
            <div key={m} className="absolute bottom-1.5" style={{ left: x(m) }}>
              {mi === 0 && (
                <span className="absolute bottom-5 -translate-x-1/2 font-serif text-base text-slate-900 dark:text-ivory-light">
                  {year}
                </span>
              )}
              <span className="absolute bottom-0 -translate-x-1/2 text-[11px] text-cloud-dark dark:text-cloud-light">
                {MONTH_LABELS[mi]}
              </span>
            </div>
          ))}
        </div>

        <div className="relative border-t border-ivory-dark dark:border-slate-700">
          {/* Grid: solid lines at January, light lines at the other co-op term starts */}
          <div className="pointer-events-none absolute inset-y-0" style={{ left: LABEL_COL, width: trackW }}>
            {ticks.map(({ m, mi }) => (
              <span
                key={m}
                className={cn(
                  'absolute inset-y-0 w-px',
                  mi === 0 ? 'bg-ivory-dark dark:bg-slate-700' : 'bg-ivory-dark/50 dark:bg-slate-700/40'
                )}
                style={{ left: x(m) }}
              />
            ))}
            {showNow && (
              <span className="absolute inset-y-0 w-px border-l border-dashed border-accent" style={{ left: nowX }}>
                <span className="absolute -top-px left-1 rounded-sm bg-accent px-1 py-px text-[10px] font-medium uppercase tracking-wider text-white">
                  Now
                </span>
              </span>
            )}
          </div>

          {lanes.map((lane) => (
            <div key={lane.key} className="relative flex border-b border-ivory-dark dark:border-slate-700" style={{ height: lane.height }}>
              <div
                className="sticky left-0 z-10 flex flex-shrink-0 items-center bg-ivory pl-1 text-xs font-medium uppercase tracking-[0.16em] text-cloud-dark dark:bg-slate-900 dark:text-cloud-light"
                style={{ width: LABEL_COL }}
              >
                {lane.label}
              </div>
              <div className="relative" style={{ width: trackW }}>
                {lane.placed.map((p) => (
                  <TimelineCard key={p.item.id} placed={p} onOpen={onOpen} />
                ))}
              </div>
            </div>
          ))}

          {/* Education spans the whole range */}
          <div className="relative flex" style={{ height: 76 }}>
            <div
              className="sticky left-0 z-10 flex flex-shrink-0 items-center bg-ivory pl-1 text-xs font-medium uppercase tracking-[0.16em] text-cloud-dark dark:bg-slate-900 dark:text-cloud-light"
              style={{ width: LABEL_COL }}
            >
              Education
            </div>
            <a
              href={education.website}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute top-3 flex h-[52px] items-center gap-3 overflow-hidden rounded-lg px-3 text-white"
              style={{
                left: LABEL_COL,
                width: trackW,
                background: showNow
                  ? `linear-gradient(90deg, #CC785C ${(nowX / trackW) * 100}%, #D4A27F ${(nowX / trackW) * 100}%)`
                  : '#CC785C',
              }}
            >
              <span className="h-8 w-8 flex-shrink-0 overflow-hidden rounded-full bg-white p-0.5">
                <img src={education.logo} alt="" className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0 truncate text-sm">
                <span className="font-serif text-base">{education.school}</span>
                <span className="mx-2 text-white/70">·</span>
                <span className="text-white/90">{education.degree}</span>
                <span className="mx-2 text-white/70">·</span>
                <span className="font-semibold">{education.gpa}</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Section ---------- */

export default function ExperienceSection() {
  const [view, setView] = useState('timeline');
  const [selectedId, setSelectedId] = useState(experiences[0].id);
  const sectionRef = useRef(null);

  // The timeline needs width; start phones on the list.
  useEffect(() => {
    if (window.matchMedia('(max-width: 767px)').matches) setView('list');
  }, []);

  const openRole = (id) => {
    setSelectedId(id);
    setView('list');
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={sectionRef} id="experience" className="scroll-mt-4 bg-ivory px-6 py-24 md:py-32 dark:bg-slate-900">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, ease }}
          className="mb-12 text-center"
        >
          <p className="mb-4 text-xs uppercase tracking-[0.3em] text-accent dark:text-accent-muted">Experience</p>
          <h2 className="text-4xl font-light text-slate-900 md:text-5xl dark:text-ivory-light">
            Where I've <span className="font-semibold">Worked</span>
          </h2>
          <p className="mt-4 text-cloud-dark dark:text-cloud-light">Engineering, robotics and research roles since 2023.</p>
          <div className="mt-8">
            <ViewSwitch view={view} onChange={setView} />
          </div>
        </motion.div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease }}
            className={view === 'list' ? 'mx-auto max-w-6xl' : ''}
          >
            {view === 'timeline' ? (
              <TimelineView onOpen={openRole} />
            ) : (
              <ListView selectedId={selectedId} onSelect={setSelectedId} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
