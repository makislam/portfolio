import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { categoriesOf, cn } from '@/lib/utils';
import ProjectImage from './ProjectImage';
import ProjectLinks from './ProjectLinks';
import Meta from './Meta';
import { useOpenProject } from './useOpenProject';

// Featured projects as large alternating rows, like the chapters of a case
// study. Everything else follows as rows with a small picture.
export default function ChaptersProjects({ projects, onSelect }) {
  const open = useOpenProject(onSelect);
  const featured = projects.filter((p) => p.featured);
  const others = projects.filter((p) => !p.featured);
  const lead = featured.length ? featured : projects.slice(0, 3);
  const list = featured.length ? others : projects.slice(3);

  return (
    <div>
      <div className="space-y-16 md:space-y-24">
        {lead.map((project, i) => (
          <motion.article
            key={project.id}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="group relative snap-center grid md:grid-cols-2 gap-6 md:gap-14 items-center"
          >
            <div className={cn('aspect-[4/3] rounded-3xl overflow-hidden bg-white dark:bg-slate-900', i % 2 === 1 && 'md:order-2')}>
              <ProjectImage project={project} />
            </div>
            <div>
              <Meta
                className="text-sm text-cloud-dark dark:text-cloud-light capitalize"
                items={[
                  project.year,
                  categoriesOf(project).join(', '),
                  project.in_progress && <span className="text-accent dark:text-accent-muted">In progress</span>,
                ]}
              />
              <h3 className="mt-3 text-3xl md:text-4xl font-light tracking-tight text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
                {project.title}
              </h3>
              <p className="mt-4 text-cloud-dark dark:text-cloud-light leading-relaxed max-w-md">{project.description}</p>
              <div className="mt-6 flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-ivory-light border-b border-slate-900/30 dark:border-ivory/30 pb-0.5 group-hover:border-accent group-hover:text-accent transition-colors">
                  View project <ArrowUpRight className="w-4 h-4" />
                </span>
                <ProjectLinks project={project} />
              </div>
            </div>
            <button type="button" onClick={() => open(project)} aria-label={`Open ${project.title}`} className="absolute inset-0 rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-8 focus-visible:ring-offset-ivory dark:focus-visible:ring-offset-slate-800" />
          </motion.article>
        ))}
      </div>

      {list.length > 0 && (
        <div className="mt-20 md:mt-28 snap-start scroll-mt-16">
          <p className="text-sm uppercase tracking-[0.3em] text-accent dark:text-accent-muted mb-6">More projects</p>
          <ul className="grid grid-cols-1 lg:grid-cols-2 gap-x-10">
            {list.map((project) => (
              <li key={project.id} className="border-t border-ivory-dark dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => open(project)}
                  className="group w-full text-left flex items-center gap-4 py-4 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="w-20 h-16 md:w-24 md:h-[4.5rem] rounded-xl overflow-hidden bg-white dark:bg-slate-900 flex-shrink-0">
                    <ProjectImage project={project} fit="cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-base font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors truncate">
                        {project.title}
                      </span>
                      <span className="text-sm text-cloud-dark dark:text-cloud-light flex-shrink-0">{project.year}</span>
                    </span>
                    <span className="block mt-1 text-sm text-cloud-dark dark:text-cloud-light line-clamp-1">{project.description}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
