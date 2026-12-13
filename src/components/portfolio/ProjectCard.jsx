import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

// Small webp copy made by scripts/optimize-images.mjs, if the image lives in /projects.
const thumbFor = (url) => {
  if (!url?.startsWith('/projects/')) return null;
  const file = url.substring(url.lastIndexOf('/') + 1);
  return `/projects/thumbs/thumb-${file.substring(0, file.lastIndexOf('.'))}.webp`;
};

export default function ProjectCard({ project, number, index, onSelect }) {
  const navigate = useNavigate();
  // Projects with a route open their own page instead of the modal.
  const open = () => (project.route ? navigate(project.route) : onSelect(project));
  const thumb = thumbFor(project.image_url);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: (index % 3) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        onClick={open}
        className="group block w-full overflow-hidden rounded-[3px] border border-ivory-dark bg-ivory-light text-left shadow-[0_1px_2px_rgba(25,25,25,0.04)] transition-shadow hover:shadow-[0_10px_30px_-12px_rgba(25,25,25,0.25)] dark:border-slate-700 dark:bg-slate-800"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-white dark:bg-slate-900">
          {project.image_url ? (
            <picture>
              {thumb && <source srcSet={thumb} type="image/webp" />}
              <img
                src={project.image_url}
                alt={project.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            </picture>
          ) : (
            <div className="flex h-full w-full items-center justify-center font-serif text-6xl text-cloud-light">
              {project.title?.charAt(0)}
            </div>
          )}
          {project.in_progress && (
            <span className="absolute left-3 top-3 rounded-full bg-ivory-light/90 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-slate-800 backdrop-blur-sm dark:bg-slate-900/80 dark:text-ivory-dark">
              In progress
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-3 border-t border-ivory-dark bg-ivory px-4 py-3.5 dark:border-slate-700 dark:bg-slate-800">
          <span className="font-mono text-[11px] tabular-nums text-accent">{String(number).padStart(2, '0')}</span>
          <h3 className="min-w-0 flex-1 truncate font-serif text-lg text-slate-900 transition-colors group-hover:text-accent dark:text-ivory-light">
            {project.card_title ?? project.title}
          </h3>
        </div>
      </button>
    </motion.article>
  );
}
