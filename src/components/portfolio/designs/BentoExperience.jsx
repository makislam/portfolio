import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { experiences, education } from '@/data/experience';
import { cn } from '@/lib/utils';
import SectionHeading from './SectionHeading';

function Tile({ href, className, children, index }) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, scale: 0.97 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index, 6) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group relative flex flex-col justify-between rounded-[28px] p-6 md:p-7 transition-shadow duration-300 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ivory dark:focus-visible:ring-offset-slate-900',
        className
      )}
    >
      {children}
      <ArrowUpRight className="absolute top-6 right-6 w-5 h-5 opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-focus-visible:opacity-100 transition-all duration-300" />
    </motion.a>
  );
}

// Apple-style bento grid. Current roles get the large tiles.
export default function BentoExperience() {
  return (
    <section id="experience" className="py-24 md:py-32 px-6 bg-ivory dark:bg-slate-900">
      <div className="max-w-6xl mx-auto">
        <SectionHeading index="01" eyebrow="Experience" title="Where I've" emphasis="Worked" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {experiences.map((e, i) => {
            const now = /present/i.test(e.period);
            return (
              <Tile
                key={e.id}
                index={i}
                href={e.website}
                className={cn(
                  'bg-ivory-light dark:bg-slate-800 text-slate-900 dark:text-ivory-light',
                  now ? 'lg:col-span-3 min-h-[260px] md:min-h-[320px]' : 'lg:col-span-2 min-h-[210px]'
                )}
              >
                <div className="flex items-start gap-3 pr-8">
                  <span className={cn('rounded-2xl bg-white flex items-center justify-center flex-shrink-0 overflow-hidden', now ? 'w-16 h-16' : 'w-12 h-12')}>
                    <img src={e.logo} alt="" className={cn('object-contain', now ? 'w-12 h-12' : 'w-9 h-9')} />
                  </span>
                  <span className="inline-flex items-center h-7 px-3 rounded-lg border border-ivory-dark dark:border-slate-600 text-xs font-medium text-cloud-dark dark:text-cloud-light">
                    {e.type}
                  </span>
                  {now && (
                    <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg bg-accent-light dark:bg-accent/20 text-xs font-medium text-accent dark:text-accent-muted">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                      Now
                    </span>
                  )}
                </div>
                <div className="mt-8">
                  <p className="text-xs text-cloud-dark dark:text-cloud-light mb-2">
                    {e.period} · {e.location}
                  </p>
                  <h3 className={cn('font-medium tracking-tight group-hover:text-accent dark:group-hover:text-accent-muted transition-colors', now ? 'text-3xl md:text-4xl' : 'text-2xl')}>
                    {e.company}
                  </h3>
                  <p className={cn('mt-1 text-cloud-dark dark:text-cloud-light', now ? 'text-base md:text-lg' : 'text-sm')}>
                    {e.role}
                  </p>
                </div>
              </Tile>
            );
          })}

          <Tile
            index={experiences.length}
            href={education.website}
            className={cn(
              'bg-accent text-white min-h-[210px] sm:col-span-2',
              // Fill whatever is left of the last row on large screens.
              experiences.filter((e) => !/present/i.test(e.period)).length % 3 === 1 ? 'lg:col-span-4' : 'lg:col-span-6'
            )}
          >
            <div className="flex items-start gap-3 pr-8">
              <span className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center flex-shrink-0 overflow-hidden">
                <img src={education.logo} alt="" className="w-9 h-9 object-contain" />
              </span>
              <span className="inline-flex items-center h-7 px-3 rounded-lg border border-white/40 text-xs font-medium">
                Education
              </span>
            </div>
            <div className="mt-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <p className="text-xs text-white/80 mb-2">{education.period} · {education.location}</p>
                <h3 className="text-2xl md:text-3xl font-medium tracking-tight">{education.school}</h3>
                <p className="mt-1 text-sm text-white/90">{education.degree}</p>
              </div>
              <p className="text-3xl md:text-4xl font-light tracking-tight whitespace-nowrap">{education.gpa}</p>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}
