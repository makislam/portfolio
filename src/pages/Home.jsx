import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { motion, MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { categoriesOf } from '@/lib/utils';
import { useScrollSnap } from '@/hooks/useScrollSnap';

import Hero from '@/components/portfolio/Hero';
import ProjectFilter from '@/components/portfolio/ProjectFilter';
import ProjectModal from '@/components/portfolio/ProjectModal';
import Heading from '@/components/portfolio/chapters/Heading';
import ChaptersExperience from '@/components/portfolio/chapters/ChaptersExperience';
import ChaptersProjects from '@/components/portfolio/chapters/ChaptersProjects';

export default function Home() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);
  // Scrolling comes to rest on the hero, each section heading, each year and each featured project.
  useScrollSnap();

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date'),
  });

  const filteredProjects = useMemo(() => {
    if (activeFilter === 'all') return projects;
    return projects.filter(p => categoriesOf(p).includes(activeFilter));
  }, [projects, activeFilter]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-ivory-light dark:bg-slate-900">
      <Hero />

      <ChaptersExperience />

      {/* Projects Section */}
      <section id="projects" className="snap-start py-24 md:py-32 px-6 bg-ivory dark:bg-slate-800">
        <div className="max-w-7xl mx-auto">
          <Heading
            eyebrow="Selected Work"
            title="Featured"
            emphasis="Projects"
            aside={
              <div className="md:max-w-[34rem]">
                <ProjectFilter
                  activeFilter={activeFilter}
                  onFilterChange={setActiveFilter}
                  align="start"
                />
              </div>
            }
          />

          {isLoading ? (
            <div className="flex justify-center items-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-accent" />
            </div>
          ) : filteredProjects.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-20"
            >
              <p className="text-cloud-dark dark:text-cloud-light text-lg">
                No projects found in this category yet.
              </p>
              <p className="text-cloud dark:text-cloud text-sm mt-2">
                Add projects from the dashboard to showcase your work.
              </p>
            </motion.div>
          ) : (
            <ChaptersProjects projects={filteredProjects} onSelect={setSelectedProject} />
          )}
        </div>
      </section>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </div>
    </MotionConfig>
  );
}
