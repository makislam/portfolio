import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { DESIGNS } from './useDesign';

// Preview-only control to compare layouts. Shows when the URL has ?design=.
export default function DesignSwitcher({ design, onChange }) {
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)]">
      <div
        role="radiogroup"
        aria-label="Layout for experience and projects"
        className="flex items-center gap-1 p-1 rounded-full bg-ivory-light/90 dark:bg-slate-800/90 backdrop-blur-md border border-ivory-dark dark:border-slate-700 shadow-lg overflow-x-auto"
      >
        <span className="hidden sm:block pl-3 pr-2 font-spec text-[11px] uppercase tracking-[0.18em] text-cloud-dark dark:text-cloud-light">
          Layout
        </span>
        {DESIGNS.map((d) => {
          const active = d.value === design;
          return (
            <button
              key={d.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(d.value)}
              className={cn(
                'relative px-3.5 sm:px-4 h-9 rounded-full text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                active
                  ? 'text-ivory-light dark:text-slate-900'
                  : 'text-slate-800 dark:text-ivory hover:bg-ivory-dark dark:hover:bg-slate-700'
              )}
            >
              {active && (
                <motion.span
                  layoutId="design-switcher-active"
                  className="absolute inset-0 rounded-full bg-slate-900 dark:bg-ivory"
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }}
                />
              )}
              <span className="relative z-10">{d.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
