import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

// The site's own heading style (small accent eyebrow over a light title),
// set left-aligned with an optional element on the right.
export default function Heading({ eyebrow, title, emphasis, aside, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={cn('flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12 md:mb-16', className)}
    >
      <div>
        <p className="text-sm uppercase tracking-[0.3em] text-accent dark:text-accent-muted mb-4">{eyebrow}</p>
        <h2 className="text-4xl md:text-5xl font-light text-slate-900 dark:text-ivory-light">
          {title} <span className="font-medium">{emphasis}</span>
        </h2>
      </div>
      {aside}
    </motion.div>
  );
}
