import React from 'react';
import { cn } from '@/lib/utils';

// Short facts side by side, kept apart by space instead of separators.
export default function Meta({ items, className }) {
  return (
    <span className={cn('flex flex-wrap gap-x-4 gap-y-1', className)}>
      {items.filter(Boolean).map((item, i) => (
        <span key={i}>{item}</span>
      ))}
    </span>
  );
}
