import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { motion, MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { categoriesOf } from '@/lib/utils';

import Hero from '@/components/portfolio/Hero';
import ProjectCard from '@/components/portfolio/ProjectCard';
import ProjectFilter from '@/components/portfolio/ProjectFilter';
import ProjectModal from '@/components/portfolio/ProjectModal';
import ExperienceSection from '@/components/portfolio/ExperienceSection';

import { useDesign } from '@/components/portfolio/designs/useDesign';
import DesignSwitcher from '@/components/portfolio/designs/DesignSwitcher';
import SectionHeading from '@/components/portfolio/designs/SectionHeading';
import BlueprintExperience from '@/components/portfolio/designs/BlueprintExperience';
import BlueprintProjects from '@/components/portfolio/designs/BlueprintProjects';
import BentoExperience from '@/components/portfolio/designs/BentoExperience';
import BentoProjects from '@/components/portfolio/designs/BentoProjects';
import TimelineExperience from '@/components/portfolio/designs/TimelineExperience';
import ShelfProjects from '@/components/portfolio/designs/ShelfProjects';

// The original card grid, kept as the "classic" layout.
function ClassicProjects({ projects, onSelect }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10">
      {projects.map((project, index) => (
        <ProjectCard key={project.id} project={project} index={index} onSelect={onSelect} />
      ))}
    </div>
  );
}

const LAYOUTS = {
  classic: { Experience: ExperienceSection, Projects: ClassicProjects },
  blueprint: { Experience: BlueprintExperience, Projects: BlueprintProjects },
  bento: { Experience: BentoExperience, Projects: BentoProjects },
  timeline: { Experience: TimelineExperience, Projects: ShelfProjects },
};

export default function Home() {
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState(null);
  const { design, preview, setDesign } = useDesign();
  const { Experience, Projects } = LAYOUTS[design];
  const classic = design === 'classic';

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => base44.entities.Project.list('-created_date'),
  });

  const filteredProjects = useMemo(() => {
    if (activeFilter === 'all') return projects;
    return projects.filter(p => categoriesOf(p).includes(activeFilter));
  }, [projects, activeFilter]);

  const filter = (
    <ProjectFilter
      activeFilter={activeFilter}
      onFilterChange={setActiveFilter}
      align={classic ? 'center' : 'start'}
    />
  );

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-ivory-light dark:bg-slate-900">
      <Hero />

      <Experience key={design} />

      {/* Projects Section */}
      <section id="projects" className="py-24 md:py-32 px-6 bg-ivory dark:bg-slate-800">
        <div className="max-w-7xl mx-auto">
          {classic ? (
            <>
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8 }}
                className="text-center mb-16"
              >
                <p className="text-sm uppercase tracking-[0.3em] text-accent mb-4">
                  Selected Work
                </p>
                <h2 className="text-4xl md:text-5xl font-light text-slate-900 dark:text-ivory-light">
                  Featured <span className="font-medium">Projects</span>
                </h2>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="mb-12"
              >
                {filter}
              </motion.div>
            </>
          ) : (
            <SectionHeading
              index="02"
              eyebrow="Selected Work"
              title="Featured"
              emphasis="Projects"
              aside={<div className="md:max-w-[34rem]">{filter}</div>}
            />
          )}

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
            <Projects key={design} projects={filteredProjects} onSelect={setSelectedProject} />
          )}
        </div>
      </section>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />

      {preview && <DesignSwitcher design={design} onChange={setDesign} />}
    </div>
    </MotionConfig>
  );
}
