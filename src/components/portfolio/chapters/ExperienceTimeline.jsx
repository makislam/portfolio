import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { experiences, parsePeriod, monthsIn } from '@/data/experience';
import Meta from './Meta';
import Logo from './Logo';

const formatLength = (months) => {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} yr${y > 1 ? 's' : ''}`, m && `${m} mo${m > 1 ? 's' : ''}`].filter(Boolean).join(' ');
};

// Every role as a bar on one shared time axis, so overlaps and gaps show.
export default function ExperienceTimeline() {
  const { rows, startYear, endYear, span, now } = useMemo(() => {
    const today = new Date();
    const nowIdx = today.getFullYear() * 12 + today.getMonth();
    const parsed = experiences
      .map((e) => ({ ...e, p: parsePeriod(e.period, today) }))
      .filter((e) => e.p)
      .sort((a, b) => b.p.start - a.p.start);
    const first = Math.min(...parsed.map((e) => e.p.start));
    const last = Math.max(nowIdx, ...parsed.map((e) => e.p.end));
    const sY = Math.floor(first / 12);
    const eY = Math.floor(last / 12) + 1;
    return { rows: parsed, startYear: sY, endYear: eY, span: (eY - sY) * 12, now: nowIdx };
  }, []);

  const pct = (monthIdx) => `${((monthIdx - startYear * 12) / span) * 100}%`;
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  const nowInRange = now < endYear * 12;

  return (
    <div className="snap-start scroll-mt-16 border-t border-ivory-dark dark:border-slate-800 pt-8">
      {/* Year axis */}
      <div className="grid md:grid-cols-[16rem_1fr] gap-x-8 mb-4">
        <div className="hidden md:block" />
        <div className="relative h-6">
          {years.map((y, i) => (
            <span
              key={y}
              className={`absolute top-0 ${
                i === 0 ? '' : i === years.length - 1 ? '-translate-x-full' : '-translate-x-1/2'
              }`}
              style={{ left: pct(y * 12) }}
            >
              {/* Years tick in from left to right */}
              <motion.span
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                className="block text-sm text-cloud-dark dark:text-cloud-light"
              >
                {y}
              </motion.span>
            </span>
          ))}
        </div>
      </div>

      <ul className="relative">
        {rows.map((r, i) => (
          <motion.li
            key={r.id}
            initial={{ opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="group/row grid md:grid-cols-[16rem_1fr] gap-x-8 gap-y-2 items-center py-3 md:py-4 border-b border-ivory-dark/70 dark:border-slate-800/70"
          >
            <a
              href={r.website}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
            >
              <Logo item={r} className="w-10 h-10 rounded-xl" padClass="p-1" />
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
                  {r.company}
                </span>
                <span className="block truncate text-sm font-light text-slate-700 dark:text-ivory">{r.role}</span>
              </span>
            </a>

            <div className="relative h-8">
              {/* Year gridlines */}
              {years.map((y) => (
                <span
                  key={y}
                  className="absolute inset-y-0 w-px bg-ivory-dark dark:bg-slate-800"
                  style={{ left: pct(y * 12) }}
                />
              ))}
              {nowInRange && (
                <span className="absolute inset-y-0 w-px bg-accent/50 animate-pulse motion-reduce:animate-none" style={{ left: pct(now + 1) }} />
              )}
              <motion.span
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1, delay: 0.15 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                title={`${r.period}, ${formatLength(monthsIn(r.p))}`}
                className={`absolute top-1.5 bottom-1.5 origin-left rounded-full transition-[top,bottom,filter] duration-300 group-hover/row:top-0.5 group-hover/row:bottom-0.5 group-hover/row:brightness-110 ${
                  r.p.present
                    ? 'bg-gradient-to-r from-accent to-accent/40 dark:from-accent-muted dark:to-accent-muted/30'
                    : 'bg-accent dark:bg-accent-muted'
                }`}
                style={{ left: pct(r.p.start), width: `max(0.5rem, ${(monthsIn(r.p) / span) * 100}%)` }}
              >
                {/* Current roles end in a live, pulsing dot once the bar has grown */}
                {r.p.present && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 1.1 + i * 0.06 }}
                    className="absolute right-0 top-1/2 -mt-1.5 h-3 w-3"
                  >
                    <span className="absolute inset-0 rounded-full bg-accent dark:bg-accent-muted opacity-60 animate-ping motion-reduce:animate-none" />
                    <span className="relative block h-3 w-3 rounded-full bg-accent dark:bg-accent-muted ring-2 ring-ivory dark:ring-slate-900" />
                  </motion.span>
                )}
              </motion.span>
            </div>
          </motion.li>
        ))}
      </ul>

      <Meta
        className="mt-4 text-sm text-cloud-dark dark:text-cloud-light"
        items={[
          nowInRange && (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block w-px h-3 bg-accent/50" /> Today
            </span>
          ),
        ]}
      />
    </div>
  );
}
