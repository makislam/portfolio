import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { experiences, education, parsePeriod } from '@/data/experience';
import { cn } from '@/lib/utils';
import SectionHeading from './SectionHeading';

// Bar colour per kind of role, with a matching legend.
const KINDS = {
  Internship: { label: 'Internship', bar: 'bg-accent', dot: 'bg-accent' },
  Research: { label: 'Research', bar: 'bg-slate-800 dark:bg-ivory-dark', dot: 'bg-slate-800 dark:bg-ivory-dark' },
  Startup: { label: 'Startup', bar: 'bg-accent-muted', dot: 'bg-accent-muted' },
};
const kindOf = (type) => KINDS[type] || KINDS.Internship;

// A Gantt chart of roles over the years, in the spirit of a Google
// Material data view: one lane per role, years as gridlines.
export default function TimelineExperience() {
  const { rows, edu, startYear, years } = useMemo(() => {
    const rows = experiences.map((e) => ({ ...e, span: parsePeriod(e.period) })).filter((r) => r.span);
    const edu = { ...education, span: parsePeriod(education.period) };
    const all = [...rows.map((r) => r.span), edu.span];
    const startYear = Math.floor(Math.min(...all.map((s) => s.start)) / 12);
    const endYear = Math.floor(Math.max(...all.map((s) => s.end)) / 12);
    const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
    return { rows, edu, startYear, years };
  }, []);

  const total = years.length * 12;
  const left = (s) => `${((s.start - startYear * 12) / total) * 100}%`;
  const width = (s) => `${((s.end - s.start + 1) / total) * 100}%`;

  const Grid = () => (
    <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
      {years.map((y, i) => (
        <span key={y} className="absolute top-0 bottom-0 w-px bg-ivory-dark dark:bg-slate-800" style={{ left: `${(i / years.length) * 100}%` }} />
      ))}
      <span className="absolute top-0 bottom-0 right-0 w-px bg-ivory-dark dark:bg-slate-800" />
    </div>
  );

  // The outer span places the bar; the inner one grows from the left.
  // They are split so the grow animation does not replace the centring.
  const Bar = ({ span, className, children, delay = 0 }) => (
    <span className="absolute inset-y-0 flex items-center" style={{ left: left(span), width: width(span) }}>
      <motion.span
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: 'left' }}
        className={cn('relative block w-full', className)}
      >
        {children}
      </motion.span>
    </span>
  );

  return (
    <section id="experience" className="py-24 md:py-32 px-6 bg-ivory dark:bg-slate-900">
      <div className="max-w-6xl mx-auto">
        <SectionHeading
          index="01"
          eyebrow="Experience"
          title="Where I've"
          emphasis="Worked"
          aside={
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-cloud-dark dark:text-cloud-light" aria-label="Legend">
              {Object.values(KINDS).map((k) => (
                <li key={k.label} className="flex items-center gap-2">
                  <span className={cn('w-2.5 h-2.5 rounded-full', k.dot)} />
                  {k.label}
                </li>
              ))}
            </ul>
          }
        />

        {/* Year axis */}
        <div className="grid md:grid-cols-[17rem_1fr] gap-x-6">
          <div className="hidden md:block" />
          <div className="relative h-6 font-spec text-[11px] text-cloud-dark dark:text-cloud-light" aria-hidden="true">
            {years.map((y, i) => (
              <span key={y} className="absolute top-0 pl-1.5" style={{ left: `${(i / years.length) * 100}%` }}>
                <span className="hidden sm:inline">{y}</span>
                <span className="sm:hidden">'{String(y).slice(2)}</span>
              </span>
            ))}
          </div>
        </div>

        <ol>
          {rows.map((r, i) => {
            const k = kindOf(r.type);
            return (
              <li key={r.id}>
                <a
                  href={r.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group grid md:grid-cols-[17rem_1fr] gap-x-6 gap-y-2 py-4 md:py-3 border-t border-ivory-dark dark:border-slate-800 rounded-lg hover:bg-ivory-light dark:hover:bg-slate-800/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="flex items-center gap-3 min-w-0 px-2">
                    <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center flex-shrink-0 overflow-hidden border border-ivory-dark dark:border-transparent">
                      <img src={r.logo} alt="" className="w-6 h-6 object-contain" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors truncate">
                        {r.company}
                      </span>
                      <span className="block text-xs text-cloud-dark dark:text-cloud-light truncate">{r.role}</span>
                    </span>
                  </span>
                  <span className="relative block h-9" title={`${r.company}: ${r.period}`}>
                    <Grid />
                    <Bar span={r.span} delay={i * 0.04} className={cn('h-3 md:h-4 rounded-full', k.bar)}>
                      {r.span.present && (
                        <span className="absolute -right-1 top-1/2 -translate-y-1/2 w-3 h-3 md:w-4 md:h-4 rounded-full bg-accent ring-4 ring-accent/20 animate-pulse motion-reduce:animate-none" />
                      )}
                    </Bar>
                    <span className="sr-only">{r.period}, {r.location}</span>
                  </span>
                  <span className="md:col-start-2 -mt-1 px-2 md:px-0 font-spec text-[11px] text-cloud dark:text-cloud-dark opacity-100 md:opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                    {r.period} · {r.location}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>

        {/* Education as the baseline lane under every role */}
        <a
          href={edu.website}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-6 grid md:grid-cols-[17rem_1fr] gap-x-6 gap-y-3 py-5 border-t-2 border-slate-900 dark:border-ivory-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          <span className="flex items-center gap-3 px-2">
            <span className="w-9 h-9 rounded-full bg-white flex items-center justify-center flex-shrink-0 overflow-hidden border border-ivory-dark dark:border-transparent">
              <img src={edu.logo} alt="" className="w-6 h-6 object-contain" />
            </span>
            <span>
              <span className="block font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent transition-colors">{edu.school}</span>
              <span className="block text-xs text-cloud-dark dark:text-cloud-light">{edu.gpa}</span>
            </span>
          </span>
          <span className="relative block h-12">
            <Grid />
            <Bar span={edu.span} className="h-9 rounded-full bg-accent-light dark:bg-accent/20 flex items-center px-4 overflow-hidden">
              <span className="text-xs font-medium text-accent dark:text-accent-muted truncate">{edu.degree}</span>
            </Bar>
          </span>
        </a>
      </div>
    </section>
  );
}
