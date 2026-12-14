import React from 'react';
import { cn } from '@/lib/utils';

// A company or school logo in a white bordered frame. Logos marked
// `logoFill` have their own background and fill the frame edge to edge;
// the rest get padding, optionally scaled with `logoScale`.
export default function Logo({ item, className, padClass = 'p-2 md:p-2.5' }) {
  return (
    <span
      className={cn(
        'bg-white border border-ivory-dark dark:border-slate-700 flex-shrink-0 overflow-hidden',
        !item.logoFill && padClass,
        className,
      )}
    >
      <img
        src={item.logo}
        alt=""
        className={cn('w-full h-full', item.logoFill ? 'object-cover' : 'object-contain')}
        style={item.logoScale ? { transform: `scale(${item.logoScale})` } : undefined}
      />
    </span>
  );
}
