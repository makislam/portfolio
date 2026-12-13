import React from 'react';
import { cn } from '@/lib/utils';

const categories = [
  { value: 'all', label: 'All Works' },
  { value: 'robotics', label: 'Robotics' },
  { value: 'mechanical', label: 'Mechanical' },
  { value: 'software', label: 'Software' },
  { value: 'research', label: 'Research' },
];

export default function ProjectFilter({ activeFilter, onFilterChange }) {
  return (
    <div role="tablist" aria-label="Filter projects" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {categories.map(({ value, label }) => {
        const active = activeFilter === value;
        return (
          <button
            key={value}
            role="tab"
            aria-selected={active}
            onClick={() => onFilterChange(value)}
            className={cn(
              'text-[13px] tracking-wide transition-colors',
              active
                ? 'text-slate-900 dark:text-ivory-light'
                : 'text-cloud-dark hover:text-slate-900 dark:text-cloud-light dark:hover:text-ivory-light'
            )}
          >
            <span className={cn('transition-opacity', active ? 'opacity-100' : 'opacity-40')}>[</span>
            <span className="px-1.5">{label}</span>
            <span className={cn('transition-opacity', active ? 'opacity-100' : 'opacity-40')}>]</span>
          </button>
        );
      })}
    </div>
  );
}
