import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { experiences, education, parsePeriod } from '@/data/experience';
import Heading from './Heading';
import Meta from './Meta';

// Roles grouped under the year they started. The year stays in view
// while its roles scroll past, like chapter numbers in a margin.
export default function ChaptersExperience() {
  const chapters = useMemo(() => {
    const byYear = new Map();
    for (const e of experiences) {
      const p = parsePeriod(e.period);
      const year = p ? Math.floor(p.start / 12) : '';
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push({ ...e, now: p?.present });
    }
    return [...byYear.entries()].sort((a, b) => b[0] - a[0]);
  }, []);

  return (
    <section id="experience" className="py-24 md:py-32 px-6 bg-ivory dark:bg-slate-900">
      <div className="max-w-6xl mx-auto">
        <Heading eyebrow="Experience" title="Where I've" emphasis="Worked" />

        <a
          href={education.website}
          target="_blank"
          rel="noopener noreferrer"
          className="group grid md:grid-cols-[14rem_1fr] gap-x-10 items-center border-t border-ivory-dark dark:border-slate-800 py-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-sm"
        >
          <p className="text-sm uppercase tracking-[0.3em] text-cloud-dark dark:text-cloud-light mb-4 md:mb-0">
            Education
          </p>
          <span className="flex items-center gap-4">
            <span className="w-9 h-9 rounded-lg bg-white flex items-center justify-center flex-shrink-0 overflow-hidden border border-ivory-dark dark:border-transparent">
              <img src={education.logo} alt="" className="w-7 h-7 object-contain" />
            </span>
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

        {chapters.map(([year, roles]) => (
          <div key={year} className="grid md:grid-cols-[14rem_1fr] gap-x-10 border-t border-ivory-dark dark:border-slate-800 py-8 md:py-10">
            <div>
              <p className="md:sticky md:top-24 text-5xl md:text-7xl font-extralight tracking-tight text-cloud-light dark:text-slate-700 mb-6 md:mb-0">
                {year}
              </p>
            </div>
            <ul className="space-y-8 md:space-y-10">
              {roles.map((r) => (
                <motion.li
                  key={r.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <a href={r.website} target="_blank" rel="noopener noreferrer" className="group flex gap-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">
                    <span className="w-12 h-12 rounded-xl bg-white flex items-center justify-center flex-shrink-0 overflow-hidden border border-ivory-dark dark:border-transparent">
                      <img src={r.logo} alt="" className="w-9 h-9 object-contain" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-3">
                        <span className="text-2xl md:text-3xl font-medium tracking-tight text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
                          {r.company}
                        </span>
                        {r.now && (
                          <span className="text-xs font-medium text-accent dark:text-accent-muted border border-accent-muted/60 rounded-full px-2.5 py-0.5">Now</span>
                        )}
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
