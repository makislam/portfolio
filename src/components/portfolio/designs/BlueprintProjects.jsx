import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { categoriesOf } from '@/lib/utils';
import ProjectImage from './ProjectImage';
import ProjectLinks from './ProjectLinks';
import CornerMarks from './CornerMarks';
import { useOpenProject } from './useOpenProject';

const partNo = (id) => `P-${String(id).padStart(3, '0')}`;

// A parts catalogue: each project is a numbered part with a drawing frame.
export default function BlueprintProjects({ projects, onSelect }) {
  const open = useOpenProject(onSelect);
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
      {projects.map((project, index) => (
        <motion.article
          key={project.id}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.6, delay: (index % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="group relative flex flex-col"
        >
          <div className="flex items-center justify-between mb-3 font-spec text-[11px] uppercase tracking-[0.18em] text-cloud-dark dark:text-cloud-light">
            <span>{partNo(project.id)}</span>
            <span className="flex items-center gap-3">
              {project.in_progress && (
                <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse motion-reduce:animate-none" />
                  In progress
                </span>
              )}
              <span>{project.year}</span>
            </span>
          </div>

          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-ivory-dark dark:border-slate-700 bp-grid">
            <ProjectImage project={project} />
            <CornerMarks />
          </div>

          <div className="flex items-start justify-between gap-4 mt-5">
            <h3 className="text-xl font-medium text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors">
              {project.title}
            </h3>
            <ArrowUpRight className="w-5 h-5 mt-1 flex-shrink-0 text-cloud-light dark:text-slate-600 group-hover:text-accent group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all" />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-cloud-dark dark:text-cloud-light line-clamp-2">
            {project.description}
          </p>

          <div className="mt-4 pt-4 border-t border-dashed border-cloud-light/70 dark:border-slate-700 flex items-center justify-between gap-3">
            <span className="font-spec text-[10px] uppercase tracking-[0.18em] text-accent dark:text-accent-muted">
              {categoriesOf(project).join(' / ')}
            </span>
            <ProjectLinks project={project} />
          </div>

          <button
            type="button"
            onClick={() => open(project)}
            aria-label={`Open ${project.title}`}
            className="absolute inset-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-ivory dark:focus-visible:ring-offset-slate-800"
          />
        </motion.article>
      ))}
    </div>
  );
}
