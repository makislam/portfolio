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
    <div className="border-t border-ivory-dark dark:border-slate-800 pt-8">
      {/* Year axis */}
      <div className="grid md:grid-cols-[16rem_1fr] gap-x-8 mb-4">
        <div className="hidden md:block" />
        <div className="relative h-6">
          {years.map((y, i) => (
            <span
              key={y}
              className={`absolute top-0 text-sm text-cloud-dark dark:text-cloud-light ${
                i === 0 ? '' : i === years.length - 1 ? '-translate-x-full' : '-translate-x-1/2'
              }`}
              style={{ left: pct(y * 12) }}
            >
              {y}
            </span>
          ))}
        </div>
      </div>

      <ul className="relative">
        {rows.map((r, i) => (
          <motion.li
            key={r.id}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="grid md:grid-cols-[16rem_1fr] gap-x-8 gap-y-2 items-center py-3 md:py-4 border-b border-ivory-dark/70 dark:border-slate-800/70"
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
                <span className="absolute inset-y-0 w-px bg-accent/50" style={{ left: pct(now + 1) }} />
              )}
              <motion.span
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                title={`${r.period} · ${formatLength(monthsIn(r.p))}`}
                className={`absolute top-1.5 bottom-1.5 origin-left rounded-full ${
                  r.p.present
                    ? 'bg-gradient-to-r from-accent to-accent/40 dark:from-accent-muted dark:to-accent-muted/30'
                    : 'bg-accent dark:bg-accent-muted'
                }`}
                style={{ left: pct(r.p.start), width: `max(0.5rem, ${(monthsIn(r.p) / span) * 100}%)` }}
              />
            </div>
          </motion.li>
        ))}
      </ul>

      <Meta
        className="mt-4 text-sm text-cloud-dark dark:text-cloud-light"
        items={[
          'Hover a bar for exact dates',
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
