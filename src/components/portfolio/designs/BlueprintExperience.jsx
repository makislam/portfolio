import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { experiences, education, parsePeriod } from '@/data/experience';
import SectionHeading from './SectionHeading';

const pad = (n) => String(n).padStart(2, '0');

// A dimension line across the full span of the career, like a callout on
// a mechanical drawing: |<-------- 2022  ·  9 roles  ·  2027 -------->|
function DimensionLine({ from, to, label }) {
  return (
    <div className="flex items-center gap-3 font-spec text-[11px] uppercase tracking-[0.18em] text-cloud-dark dark:text-cloud-light" aria-hidden="true">
      <span>{from}</span>
      <span className="relative flex-1 h-px bg-cloud-light dark:bg-slate-700">
        <span className="absolute -left-px -top-[5px] h-[11px] w-px bg-cloud dark:bg-cloud-dark" />
        <span className="absolute -right-px -top-[5px] h-[11px] w-px bg-cloud dark:bg-cloud-dark" />
        <span className="absolute left-0 -top-[3px] border-y-[3.5px] border-y-transparent border-r-[7px] border-r-cloud dark:border-r-cloud-dark" />
        <span className="absolute right-0 -top-[3px] border-y-[3.5px] border-y-transparent border-l-[7px] border-l-cloud dark:border-l-cloud-dark" />
        <span className="absolute left-1/2 -translate-x-1/2 -top-2 px-3 bg-ivory dark:bg-slate-900 text-accent dark:text-accent-muted whitespace-nowrap">
          {label}
        </span>
      </span>
      <span>{to}</span>
    </div>
  );
}

function Row({ index, href, logo, title, subtitle, period, location, tag, now, extra }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index, 6) * 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative grid grid-cols-[2.5rem_1fr_auto] md:grid-cols-[3rem_10rem_1fr_9rem_6.5rem_1.5rem] items-center gap-x-4 gap-y-1 py-5 md:py-6 px-2 md:px-4 -mx-2 md:-mx-4 rounded-xl border-t border-ivory-dark dark:border-slate-800 hover:bg-ivory-light dark:hover:bg-slate-800/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="font-spec text-xs text-cloud dark:text-cloud-dark self-start md:self-center pt-1 md:pt-0">
          {pad(index + 1)}
        </span>

        <span className="hidden md:flex items-center gap-2 font-spec text-xs uppercase tracking-wider text-cloud-dark dark:text-cloud-light">
          {now && <span className="relative flex w-1.5 h-1.5"><span className="absolute inset-0 rounded-full bg-accent animate-ping opacity-60 motion-reduce:animate-none" /><span className="relative w-1.5 h-1.5 rounded-full bg-accent" /></span>}
          {period}
        </span>

        <span className="flex items-center gap-4 min-w-0">
          <span className="w-10 h-10 md:w-11 md:h-11 rounded-xl bg-white dark:bg-ivory-light flex items-center justify-center flex-shrink-0 border border-ivory-dark dark:border-transparent overflow-hidden">
            <img src={logo} alt="" className="w-8 h-8 object-contain grayscale group-hover:grayscale-0 transition duration-300" />
          </span>
          <span className="min-w-0">
            <span className="block text-lg md:text-xl font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors truncate">
              {title}
            </span>
            <span className="block text-sm text-cloud-dark dark:text-cloud-light">{subtitle}</span>
            <span className="md:hidden mt-1 flex items-center gap-2 font-spec text-[11px] uppercase tracking-wider text-cloud dark:text-cloud">
              {now && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
              {period} · {location}
            </span>
            {extra}
          </span>
        </span>

        <span className="hidden md:block text-sm text-cloud-dark dark:text-cloud-light">{location}</span>

        <span className="hidden md:inline-flex justify-self-start font-spec text-[10px] uppercase tracking-[0.16em] px-2 py-1 rounded border border-accent-muted/60 text-accent dark:text-accent-muted dark:border-accent/30">
          {tag}
        </span>

        <ArrowUpRight className="w-4 h-4 text-cloud-light dark:text-slate-600 group-hover:text-accent group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all justify-self-end" />
      </a>
    </motion.li>
  );
}

export default function BlueprintExperience() {
  const span = useMemo(() => {
    const periods = [...experiences.map((e) => e.period), education.period].map((p) => parsePeriod(p)).filter(Boolean);
    const from = Math.floor(Math.min(...periods.map((p) => p.start)) / 12);
    const to = Math.floor(Math.max(...periods.map((p) => p.end)) / 12);
    const orgs = new Set(experiences.map((e) => e.company)).size;
    return { from, to, orgs };
  }, []);

  return (
    <section id="experience" className="py-24 md:py-32 px-6 bg-ivory dark:bg-slate-900">
      <div className="max-w-6xl mx-auto">
        <SectionHeading index="01" eyebrow="Experience" title="Where I've" emphasis="Worked" />

        <DimensionLine
          from={span.from}
          to={span.to}
          label={`${experiences.length} roles · ${span.orgs} organizations`}
        />

        <div className="hidden md:grid grid-cols-[3rem_10rem_1fr_9rem_6.5rem_1.5rem] gap-x-4 px-2 mt-12 mb-3 font-spec text-[10px] uppercase tracking-[0.2em] text-cloud dark:text-cloud-dark" aria-hidden="true">
          <span>Ref</span>
          <span>Period</span>
          <span>Organization / Role</span>
          <span>Location</span>
          <span>Type</span>
          <span />
        </div>

        <ol className="mt-8 md:mt-0 border-b border-ivory-dark dark:border-slate-800">
          {experiences.map((e, i) => (
            <Row
              key={e.id}
              index={i}
              href={e.website}
              logo={e.logo}
              title={e.company}
              subtitle={e.role}
              period={e.period}
              location={e.location}
              tag={e.type}
              now={/present/i.test(e.period)}
            />
          ))}
        </ol>

        <ol className="mt-10 border-b-2 border-double border-ivory-dark dark:border-slate-800">
          <Row
            index={experiences.length}
            href={education.website}
            logo={education.logo}
            title={education.school}
            subtitle={education.degree}
            period={education.period}
            location={education.location}
            tag="Education"
            extra={
              <span className="mt-2 inline-flex font-spec text-[11px] uppercase tracking-[0.16em] text-accent dark:text-accent-muted">
                {education.gpa}
              </span>
            }
          />
        </ol>
      </div>
    </section>
  );
}
