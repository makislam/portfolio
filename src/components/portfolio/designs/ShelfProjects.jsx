import React, { useRef, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { categoriesOf, cn } from '@/lib/utils';
import ProjectImage from './ProjectImage';
import ProjectLinks from './ProjectLinks';
import { useOpenProject } from './useOpenProject';

// Apple-style horizontal shelf, grouped by year like a timeline.
export default function ShelfProjects({ projects, onSelect }) {
  const open = useOpenProject(onSelect);
  const scroller = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };

  useEffect(() => {
    update();
    const el = scroller.current;
    el?.scrollTo({ left: 0 });
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [projects]);

  const page = (dir) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  const navBtn =
    'w-11 h-11 rounded-full flex items-center justify-center bg-ivory-light dark:bg-slate-700 text-slate-900 dark:text-ivory-light border border-ivory-dark dark:border-slate-600 hover:border-accent hover:text-accent disabled:opacity-30 disabled:pointer-events-none transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';

  return (
    <div>
      <div className="flex justify-end gap-2 mb-6">
        <button type="button" className={navBtn} onClick={() => page(-1)} disabled={edges.start} aria-label="Previous projects">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button type="button" className={navBtn} onClick={() => page(1)} disabled={edges.end} aria-label="Next projects">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <ul
        ref={scroller}
        onScroll={update}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-6 -mx-6 px-6 scroll-px-6 no-scrollbar"
        aria-label="Projects"
      >
        {projects.map((project, index) => {
          const newYear = index === 0 || projects[index - 1].year !== project.year;
          return (
            <li key={project.id} className="snap-start shrink-0 w-[80vw] sm:w-[22rem]">
              <div className="h-10 flex items-end mb-3 border-b border-ivory-dark dark:border-slate-700">
                <span
                  className={cn(
                    'font-spec text-sm pb-2 -mb-px border-b-2',
                    newYear ? 'text-slate-900 dark:text-ivory-light border-accent' : 'text-transparent border-transparent'
                  )}
                  aria-hidden={!newYear}
                >
                  {project.year}
                </span>
              </div>
              <article className="group relative rounded-[28px] bg-ivory-light dark:bg-slate-900 overflow-hidden transition-shadow hover:shadow-xl">
                <div className="relative aspect-[4/3] m-2 rounded-[20px] overflow-hidden bg-white dark:bg-slate-800">
                  <ProjectImage project={project} />
                  {project.in_progress && (
                    <span className="absolute top-3 left-3 inline-flex items-center h-6 px-2.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 text-[11px] font-medium">In progress</span>
                  )}
                </div>
                <div className="px-5 pb-5 pt-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-accent dark:text-accent-muted mb-2">
                    {categoriesOf(project).join(' · ')}
                  </p>
                  <h3 className="text-lg font-medium leading-snug text-slate-900 dark:text-ivory-light group-hover:text-accent dark:group-hover:text-accent-muted transition-colors line-clamp-2 min-h-[3.25rem]">
                    {project.title}
                  </h3>
                  <p className="mt-2 text-sm text-cloud-dark dark:text-cloud-light line-clamp-2 min-h-[2.5rem]">{project.description}</p>
                  <ProjectLinks project={project} className="mt-4 min-h-9" />
                </div>
                <button
                  type="button"
                  onClick={() => open(project)}
                  aria-label={`Open ${project.title}`}
                  className="absolute inset-0 rounded-[28px] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                />
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
