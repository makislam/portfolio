import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

// Left-aligned heading with a monospace index, in the style of a drawing
// title block: "01 / Experience" over the section title.
export default function SectionHeading({ index, eyebrow, title, emphasis, aside, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={cn('flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12 md:mb-16', className)}
    >
      <div>
        <p className="font-spec text-xs uppercase tracking-[0.22em] text-accent dark:text-accent-muted mb-4">
          <span className="text-cloud dark:text-cloud">{index}</span>
          <span className="mx-2 text-cloud-light dark:text-slate-700">/</span>
          {eyebrow}
        </p>
        <h2 className="text-4xl md:text-6xl font-light tracking-tight text-slate-900 dark:text-ivory-light">
          {title} <span className="font-medium">{emphasis}</span>
        </h2>
      </div>
      {aside}
    </motion.div>
  );
}
