import React from 'react';
import { motion } from 'framer-motion';
import { categoriesOf, cn } from '@/lib/utils';
import ProjectImage from './ProjectImage';
import ProjectLinks from './ProjectLinks';
import { useOpenProject } from './useOpenProject';

// Every fifth project gets a large tile, so the grid has an even rhythm
// whatever filter is active.
const isLarge = (index) => index % 5 === 0;

export default function BentoProjects({ projects, onSelect }) {
  const open = useOpenProject(onSelect);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-[300px] gap-4 grid-flow-dense">
      {projects.map((project, index) => {
        const large = isLarge(index);
        return (
          <motion.article
            key={project.id}
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, delay: (index % 4) * 0.05, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'group relative overflow-hidden rounded-[28px] bg-ivory-light dark:bg-slate-900 flex flex-col',
              large && 'sm:col-span-2 sm:row-span-2'
            )}
          >
            {large ? (
              <>
                <div className="absolute inset-0 bg-white dark:bg-slate-900">
                  <ProjectImage project={project} fit="cover" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/85 via-slate-900/20 to-transparent" />
                <div className="relative mt-auto p-6 md:p-8 text-white">
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    {project.in_progress && (
                      <span className="inline-flex items-center h-7 px-3 rounded-lg bg-amber-400/90 text-slate-900 text-xs font-medium">In progress</span>
                    )}
                    {categoriesOf(project).map((c) => (
                      <span key={c} className="inline-flex items-center h-7 px-3 rounded-lg bg-white/15 backdrop-blur-sm text-xs font-medium capitalize">{c}</span>
                    ))}
                  </div>
                  <h3 className="text-2xl md:text-3xl font-medium tracking-tight">{project.title}</h3>
                  <p className="mt-2 text-sm md:text-base text-white/85 max-w-xl line-clamp-2">{project.description}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-white/70">{project.year}</span>
                    <ProjectLinks project={project} tone="onImage" />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="relative flex-1 min-h-0 m-2 rounded-[20px] overflow-hidden bg-white dark:bg-slate-800">
                  <ProjectImage project={project} />
                  {project.in_progress && (
                    <span className="absolute top-3 left-3 inline-flex items-center h-6 px-2.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 text-[11px] font-medium">In progress</span>
                  )}
                </div>
                <div className="px-5 pb-5 pt-2">
                  <div className="flex items-center justify-between text-[11px] text-cloud-dark dark:text-cloud-light mb-1">
                    <span className="capitalize">{categoriesOf(project).join(' · ')}</span>
                    <span>{project.year}</span>
                  </div>
                  <h3 className="text-base font-medium leading-snug text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors line-clamp-2">
                    {project.title}
                  </h3>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => open(project)}
              aria-label={`Open ${project.title}`}
              className="absolute inset-0 rounded-[28px] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            />
          </motion.article>
        );
      })}
    </div>
  );
}
