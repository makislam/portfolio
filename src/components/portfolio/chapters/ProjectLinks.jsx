import React from 'react';
import { ExternalLink, Github } from 'lucide-react';
import { cn } from '@/lib/utils';

// Live and GitHub links, raised above a card's full-cover open button.
export default function ProjectLinks({ project, className, tone = 'default' }) {
  if (!project.live_url && !project.github_url) return null;
  const btn = cn(
    'relative z-10 inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
    tone === 'onImage'
      ? 'bg-white/15 text-white backdrop-blur-sm hover:bg-white/30'
      : 'border border-ivory-dark dark:border-slate-700 text-slate-800 dark:text-ivory hover:border-accent hover:text-accent'
  );
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {project.live_url && (
        <a href={project.live_url} target="_blank" rel="noopener noreferrer" className={btn} aria-label={`${project.title}: open link`}>
          <ExternalLink className="w-4 h-4" />
        </a>
      )}
      {project.github_url && (
        <a href={project.github_url} target="_blank" rel="noopener noreferrer" className={btn} aria-label={`${project.title}: source on GitHub`}>
          <Github className="w-4 h-4" />
        </a>
      )}
    </div>
  );
}
