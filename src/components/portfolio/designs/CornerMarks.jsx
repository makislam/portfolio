import React from 'react';
import { cn } from '@/lib/utils';

// Four small registration marks at the corners of the parent, like the
// crop marks on a technical drawing. They move outward on group hover.
export default function CornerMarks({ className }) {
  const base =
    'absolute w-3 h-3 border-accent/70 dark:border-accent-muted/70 transition-transform duration-500 ease-out motion-reduce:transition-none';
  return (
    <span aria-hidden="true" className={cn('pointer-events-none', className)}>
      <span className={cn(base, 'top-2 left-2 border-t border-l group-hover:-translate-x-1 group-hover:-translate-y-1')} />
      <span className={cn(base, 'top-2 right-2 border-t border-r group-hover:translate-x-1 group-hover:-translate-y-1')} />
      <span className={cn(base, 'bottom-2 left-2 border-b border-l group-hover:-translate-x-1 group-hover:translate-y-1')} />
      <span className={cn(base, 'bottom-2 right-2 border-b border-r group-hover:translate-x-1 group-hover:translate-y-1')} />
    </span>
  );
}
