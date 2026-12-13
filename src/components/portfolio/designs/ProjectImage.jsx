import React from 'react';
import { cn } from '@/lib/utils';

// Same image rules as ProjectCard: projects with their own page use the
// full image, the rest use the optimized webp thumbnail when one exists.
export const thumbFor = (url) => {
  const file = url.substring(url.lastIndexOf('/') + 1);
  const name = file.substring(0, file.lastIndexOf('.'));
  return `/projects/thumbs/thumb-${name}.webp`;
};

export default function ProjectImage({ project, fit = 'contain', className }) {
  const imgClass = cn(
    'w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
    project.route || fit === 'cover' ? 'object-cover' : 'object-contain',
    className
  );

  if (!project.image_url) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-ivory-dark to-ivory dark:from-slate-700 dark:to-slate-800">
        <span className="text-6xl font-light text-cloud-light dark:text-slate-600">
          {project.title?.charAt(0)}
        </span>
      </div>
    );
  }

  if (project.route) {
    return <img src={project.image_url} alt="" loading="lazy" decoding="async" className={imgClass} />;
  }

  return (
    <picture>
      <source srcSet={thumbFor(project.image_url)} type="image/webp" />
      <img src={project.image_url} alt="" loading="lazy" decoding="async" className={imgClass} />
    </picture>
  );
}
