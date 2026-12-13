import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { categoriesOf } from '@/lib/utils';

import Hero from '@/components/portfolio/Hero';
import ProjectCard from '@/components/portfolio/ProjectCard';
import ProjectFilter from '@/components/portfolio/ProjectFilter';
import ProjectModal from '@/components/portfolio/ProjectModal';
import ExperienceSection from '@/components/portfolio/ExperienceSection';

export default function Home() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date'),
  });

  const filteredProjects = useMemo(() => {
    if (activeFilter === 'all') return projects;
    return projects.filter(p => categoriesOf(p).includes(activeFilter));
  }, [projects, activeFilter]);

  // Each project keeps its number from the full list, so filtering does not renumber cards.
  const numbers = useMemo(() => new Map(projects.map((p, i) => [p.id, i + 1])), [projects]);

  return (
    <div className="min-h-screen bg-ivory-light dark:bg-slate-900">
      <Hero />

      <ExperienceSection />

      <section id="projects" className="bg-ivory-light px-6 py-24 md:py-32 dark:bg-slate-800">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="mb-12 text-center"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-cloud-dark dark:text-cloud-light">
              Selected engineering work
            </p>
            <span className="mx-auto mt-5 block h-px w-10 bg-cloud-light dark:bg-slate-600" />
            <h2 className="mt-5 text-4xl font-light text-slate-900 md:text-5xl dark:text-ivory-light">Projects</h2>
          </motion.div>

          <div className="mb-10">
            <ProjectFilter activeFilter={activeFilter} onFilterChange={setActiveFilter} />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-accent" />
            </div>
          ) : filteredProjects.length === 0 ? (
            <p className="py-20 text-center text-cloud-dark dark:text-cloud-light">Nothing in this category yet.</p>
          ) : (
            <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {filteredProjects.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  number={numbers.get(project.id)}
                  index={index}
                  onSelect={setSelectedProject}
                />
              ))}
            </motion.div>
          )}
        </div>
      </section>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </div>
  );
}
