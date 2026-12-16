import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { experiences, education, parsePeriod } from '@/data/experience';
import Heading from './Heading';
import Meta from './Meta';
import Logo from './Logo';
import ExperienceTimeline from './ExperienceTimeline';

const EASE = [0.22, 1, 0.36, 1];

const MODES = [
  { id: 'list', label: 'List' },
  { id: 'timeline', label: 'Timeline' },
];

function ModeToggle({ mode, onChange }) {
  return (
    <div role="tablist" aria-label="Experience view" className="inline-flex self-start md:self-auto rounded-full border border-ivory-dark dark:border-slate-700 p-1">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          role="tab"
          aria-selected={mode === m.id}
          onClick={() => onChange(m.id)}
          className={`px-4 py-1.5 rounded-full text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            mode === m.id
              ? 'bg-slate-900 text-ivory-light dark:bg-ivory-light dark:text-slate-900'
              : 'text-cloud-dark hover:text-slate-900 dark:text-cloud-light dark:hover:text-ivory-light'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

// Roles grouped under the year they started. The year stays in view
// while its roles scroll past, like chapter numbers in a margin.
export default function ChaptersExperience() {
  const [mode, setMode] = useState('list');
  useEffect(() => {
    const saved = window.localStorage.getItem('experienceMode');
    if (saved === 'list' || saved === 'timeline') setMode(saved);
  }, []);
  const changeMode = (m) => {
    setMode(m);
    window.localStorage.setItem('experienceMode', m);
  };

  const chapters = useMemo(() => {
    const byYear = new Map();
    for (const e of experiences) {
      const p = parsePeriod(e.period);
      const year = p ? Math.floor(p.start / 12) : '';
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(e);
    }
    return [...byYear.entries()].sort((a, b) => b[0] - a[0]);
  }, []);

  return (
    <section id="experience" className="snap-start py-24 md:py-32 px-6 bg-ivory dark:bg-slate-900">
      <div className="max-w-6xl mx-auto">
        <Heading eyebrow="Experience" title="Where I've" emphasis="Worked" aside={<ModeToggle mode={mode} onChange={changeMode} />} />

        <a
          href={education.website}
          target="_blank"
          rel="noopener noreferrer"
          className="group grid md:grid-cols-[14rem_1fr] gap-x-10 items-center border-t border-ivory-dark dark:border-slate-800 py-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          <p className="text-sm uppercase tracking-[0.3em] text-cloud-dark dark:text-cloud-light mb-4 md:mb-0">
            Education
          </p>
          <span className="flex items-center gap-5">
            <Logo item={education} className="w-16 h-16 md:w-20 md:h-20 rounded-2xl" />
            <span className="min-w-0">
              <span className="block text-base font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
                {education.school}
              </span>
              <Meta
                className="text-sm text-cloud-dark dark:text-cloud-light"
                items={[education.degree, education.period, education.gpa]}
              />
            </span>
          </span>
        </a>

        {mode === 'timeline' ? <ExperienceTimeline /> : chapters.map(([year, roles]) => (
          <div key={year} className="relative snap-start scroll-mt-16 grid md:grid-cols-[14rem_1fr] gap-x-10 py-8 md:py-10">
            {/* The rule above each year draws itself across as it scrolls in */}
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 1.1, ease: EASE }}
              className="absolute top-0 inset-x-0 h-px origin-left bg-ivory-dark dark:bg-slate-800"
            />
            <div>
              <motion.p
                initial={{ opacity: 0, x: -28 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.8, ease: EASE }}
                className="md:sticky md:top-24 text-5xl md:text-7xl font-extralight tracking-tight text-cloud-light dark:text-slate-700 mb-6 md:mb-0"
              >
                {year}
              </motion.p>
            </div>
            <ul className="space-y-8 md:space-y-10">
              {roles.map((r, i) => (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: EASE }}
                >
                  <a href={r.website} target="_blank" rel="noopener noreferrer" className="group flex gap-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">
                    {/* Logo fades up into place, and lifts a little on hover */}
                    <motion.span
                      initial={{ opacity: 0, scale: 0.92 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true, margin: '-40px' }}
                      transition={{ duration: 0.6, delay: 0.15 + i * 0.08, ease: EASE }}
                      className="flex-shrink-0 self-start transition-transform duration-300 group-hover:-translate-y-1"
                    >
                      <Logo item={r} className="block w-16 h-16 md:w-20 md:h-20 rounded-2xl shadow-sm group-hover:shadow-md transition-shadow" />
                    </motion.span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-3">
                        <span className="text-2xl md:text-3xl font-medium tracking-tight text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
                          {r.company}
                        </span>
                      </span>
                      <span className="block mt-1 text-lg font-light text-slate-800 dark:text-ivory">{r.role}</span>
                      <Meta
                        className="mt-1 text-sm text-cloud-dark dark:text-cloud-light"
                        items={[r.period, r.location, r.type]}
                      />
                    </span>
                  </a>
                </motion.li>
              ))}
            </ul>
          </div>
        ))}

      </div>
    </section>
  );
}
