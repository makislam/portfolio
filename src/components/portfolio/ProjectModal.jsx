import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Github, ChevronLeft, ChevronRight, Play, Maximize2, Youtube } from 'lucide-react';
import { categoriesOf, cn } from '@/lib/utils';
import Meta from './chapters/Meta';

const isVideo = (src) => /\.(mp4|webm|ogg|mov|mkv)$/i.test(src);
const ease = [0.22, 1, 0.36, 1];

const DevpostIcon = (props) => (
  <svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M6 106.5v299l90 100.5h320l90-100.5v-299L416 6H96L6 106.5zM199.5 174h58.9c76.9 0 138.6 44.3 138.6 138s-58.4 138-142.9 138H199.5V174zm55.3 51.9v172.2h16.1c48.2 0 76.9-30.3 76.9-86s-32.5-86.2-76.9-86.2h-16.1z" />
  </svg>
);

// Round translucent button used over the media.
function GlassButton({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'p-2.5 rounded-full bg-black/35 hover:bg-black/55 text-white backdrop-blur-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function Media({ src, alt, className, playing }) {
  if (isVideo(src)) {
    return playing ? (
      <video key={src} src={src} className={className} controls autoPlay loop muted playsInline />
    ) : (
      <video key={src} src={`${src}#t=0.1`} className={className} muted playsInline preload="metadata" />
    );
  }
  return <img src={src} alt={alt} className={className} draggable={false} />;
}

export default function ProjectModal({ project, onClose }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    setIndex(0);
    setShowVideo(false);
    setLightbox(false);
  }, [project?.id]);

  const images = project
    ? project.images?.length
      ? project.images
      : project.image_url
        ? [project.image_url]
        : []
    : [];

  const go = useCallback(
    (step) => {
      if (images.length < 2) return;
      setDirection(step);
      setIndex((i) => (i + step + images.length) % images.length);
    },
    [images.length],
  );

  const goTo = (i) => {
    setDirection(i > index ? 1 : -1);
    setIndex(i);
  };

  // Keyboard: Esc closes the top layer, arrows move through the gallery.
  useEffect(() => {
    if (!project) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (showVideo) setShowVideo(false);
        else if (lightbox) setLightbox(false);
        else onClose();
      } else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, showVideo, lightbox, onClose, go]);

  // Keep the page behind from scrolling while open.
  useEffect(() => {
    if (!project) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [project]);

  const current = images[index];
  const categories = project ? categoriesOf(project) : [];

  const links = project
    ? [
        project.video_url && { label: 'Watch video', icon: Play, onClick: () => setShowVideo(true), primary: true },
        project.live_url && { label: 'View more', icon: ExternalLink, href: project.live_url, primary: !project.video_url },
        project.github_url && { label: 'Code', icon: Github, href: project.github_url },
        project.devpost_url && { label: 'Devpost', icon: DevpostIcon, href: project.devpost_url },
        project.youtube_url && { label: 'YouTube', icon: Youtube, href: project.youtube_url },
      ].filter(Boolean)
    : [];

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label={project.title}
        >
          {/* Dimmed, blurred page behind. Kept on its own layer: a backdrop-filter on the
              scrolling overlay would stop the floating close button from staying put. */}
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/70 backdrop-blur-md" />

          {/* On phones and tablets the close button floats so it stays reachable while scrolling. */}
          <GlassButton
            onClick={onClose}
            aria-label="Close"
            className="lg:hidden fixed z-[55] right-3 top-[max(0.75rem,env(safe-area-inset-top))] sm:right-7 sm:top-7"
          >
            <X className="w-5 h-5" />
          </GlassButton>

          <div className="min-h-full flex items-start lg:items-center justify-center p-0 sm:p-4 lg:p-6">
            <motion.div
              initial={{ opacity: 0, y: 60, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ duration: 0.5, ease }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[90rem] min-h-[100dvh] sm:min-h-0 bg-ivory-light dark:bg-slate-900 sm:rounded-[1.75rem] overflow-clip lg:overflow-hidden shadow-2xl ring-1 ring-black/5 dark:ring-white/10 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem] lg:h-[min(56rem,calc(100dvh-3rem))]"
            >
              {/* Gallery: media stage with thumbnails underneath */}
              <div className="relative bg-slate-950 overflow-hidden flex flex-col min-h-0">
                {current && !isVideo(current) && (
                  <img
                    src={current}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover scale-110 blur-3xl opacity-60 saturate-150"
                  />
                )}
                <div className="relative h-[46svh] min-h-[16rem] sm:h-[56vh] lg:h-auto lg:min-h-0 lg:flex-1">
                  {images.length > 0 ? (
                    <AnimatePresence initial={false} custom={direction} mode="popLayout">
                      <motion.div
                        key={current}
                        custom={direction}
                        initial={{ opacity: 0, x: direction * 60 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: direction * -60 }}
                        transition={{ duration: 0.45, ease }}
                        drag={images.length > 1 ? 'x' : false}
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.2}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -60) go(1);
                          else if (info.offset.x > 60) go(-1);
                        }}
                        className="absolute inset-0 flex items-center justify-center px-3 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))] pb-3 sm:px-16 sm:pt-16 sm:pb-4 lg:px-20 lg:pb-5"
                      >
                        <Media
                          src={current}
                          alt={`${project.title}, image ${index + 1} of ${images.length}`}
                          playing
                          className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                        />
                      </motion.div>
                    </AnimatePresence>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-9xl font-extralight text-white/20">{project.title?.charAt(0)}</span>
                    </div>
                  )}

                  {images.length > 1 && (
                    <>
                      <GlassButton onClick={() => go(-1)} aria-label="Previous image" className="hidden sm:block absolute left-4 top-1/2 -translate-y-1/2 p-3">
                        <ChevronLeft className="w-6 h-6" />
                      </GlassButton>
                      <GlassButton onClick={() => go(1)} aria-label="Next image" className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 p-3">
                        <ChevronRight className="w-6 h-6" />
                      </GlassButton>
                    </>
                  )}
                </div>

                {/* Top bar over the media */}
                <div className="absolute top-0 inset-x-0 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-16 sm:p-4 sm:pr-20 lg:pr-4 flex items-center justify-between gap-2 bg-gradient-to-b from-black/40 to-transparent pointer-events-none">
                  {images.length > 1 ? (
                    <span className="px-3 py-1 rounded-full bg-black/35 backdrop-blur-md text-white text-sm tabular-nums">
                      {index + 1} / {images.length}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2 pointer-events-auto">
                    {current && !isVideo(current) && (
                      <GlassButton onClick={() => setLightbox(true)} aria-label="View full screen">
                        <Maximize2 className="w-5 h-5" />
                      </GlassButton>
                    )}
                  </div>
                </div>

                {images.length > 1 && (
                  <div className="relative flex-shrink-0 px-3 sm:px-6 pb-3 sm:pb-4 pt-1">
                    <div className="flex gap-2 overflow-x-auto scrollbar-none justify-start sm:justify-center">
                      {images.map((src, i) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => goTo(i)}
                          aria-label={`Show image ${i + 1}`}
                          aria-current={i === index}
                          className={cn(
                            'relative flex-shrink-0 w-16 h-11 sm:w-20 sm:h-14 rounded-lg overflow-hidden transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white',
                            i === index ? 'ring-2 ring-white opacity-100' : 'opacity-45 hover:opacity-80',
                          )}
                        >
                          <Media src={src} alt="" className="w-full h-full object-cover pointer-events-none" />
                          {isVideo(src) && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                              <Play className="w-4 h-4 text-white fill-white" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Details panel: scrolls on its own if a description runs long */}
              <div className="relative flex flex-col min-h-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="hidden lg:block absolute top-5 right-5 z-10 p-2 rounded-full text-cloud-dark hover:text-slate-900 hover:bg-ivory dark:text-cloud-light dark:hover:text-ivory-light dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <X className="w-5 h-5" />
                </button>

                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.15, ease }}
                  className="flex-1 min-h-0 lg:overflow-y-auto px-5 sm:px-10 lg:px-9 pt-7 sm:pt-8 lg:pt-10 pb-6"
                >
                  <Meta
                    className="pr-10 text-sm text-cloud-dark dark:text-cloud-light capitalize"
                    items={[
                      project.year,
                      categories.join(', '),
                      project.in_progress && <span className="text-accent dark:text-accent-muted">In progress</span>,
                    ]}
                  />
                  <h2 className="mt-3 text-3xl lg:text-[2rem] xl:text-4xl leading-tight font-light tracking-tight text-slate-900 dark:text-ivory-light">
                    {project.title}
                  </h2>
                  {project.long_description && project.description && (
                    <p className="mt-4 text-lg lg:text-base xl:text-lg font-light text-slate-700 dark:text-ivory">{project.description}</p>
                  )}
                  <p className="mt-4 text-[0.95rem] leading-relaxed text-cloud-dark dark:text-cloud-light">
                    {project.long_description || project.description}
                  </p>

                  {project.technologies?.length > 0 && (
                    <div className="mt-6">
                      <p className="text-xs uppercase tracking-[0.25em] text-cloud dark:text-cloud mb-2.5">Tools</p>
                      <ul className="flex flex-wrap gap-1.5">
                        {project.technologies.map((tech) => (
                          <li
                            key={tech}
                            className="px-2.5 py-1 rounded-full bg-ivory dark:bg-slate-800 text-xs text-slate-700 dark:text-cloud-light"
                          >
                            {tech}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </motion.div>

                {links.length > 0 && (
                  <div className="sticky bottom-0 lg:static z-10 flex-shrink-0 flex flex-wrap gap-2.5 px-5 sm:px-10 lg:px-9 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-5 border-t border-ivory-dark dark:border-slate-800 bg-ivory-light/90 dark:bg-slate-900/90 backdrop-blur-md lg:bg-transparent lg:dark:bg-transparent lg:backdrop-blur-none">
                    {links.map(({ label, icon: Icon, href, onClick, primary }) => {
                      const cls = cn(
                        'flex-1 sm:flex-none justify-center inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded-full text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900',
                        primary
                          ? 'bg-slate-900 text-ivory-light hover:bg-accent dark:bg-ivory-light dark:text-slate-900 dark:hover:bg-accent-muted'
                          : 'border border-ivory-dark dark:border-slate-700 text-slate-900 dark:text-ivory-light hover:border-accent hover:text-accent dark:hover:border-accent-muted dark:hover:text-accent-muted',
                      );
                      const inner = (
                        <>
                          <Icon className="w-4 h-4" /> {label}
                        </>
                      );
                      return href ? (
                        <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
                          {inner}
                        </a>
                      ) : (
                        <button key={label} type="button" onClick={onClick} className={cls}>
                          {inner}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* Video player */}
          <AnimatePresence>
            {showVideo && project.video_url && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVideo(false);
                }}
                className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.4, ease }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-6xl"
                >
                  <video
                    key={project.video_url}
                    className="w-full max-h-[85vh] rounded-2xl bg-black"
                    controls
                    playsInline
                    autoPlay
                  >
                    <source src={project.video_url} type="video/mp4" />
                  </video>
                </motion.div>
                <GlassButton onClick={() => setShowVideo(false)} aria-label="Close video" className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] sm:top-4 sm:right-4">
                  <X className="w-6 h-6" />
                </GlassButton>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Full-screen image */}
          <AnimatePresence>
            {lightbox && current && !isVideo(current) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox(false);
                }}
                className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center"
              >
                <motion.img
                  key={current}
                  src={current}
                  alt={`${project.title}, image ${index + 1} of ${images.length}`}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, ease }}
                  onClick={(e) => e.stopPropagation()}
                  drag={images.length > 1 ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60) go(1);
                    else if (info.offset.x > 60) go(-1);
                  }}
                  draggable={false}
                  className="max-w-[94vw] max-h-[92dvh] object-contain rounded-lg"
                />
                <GlassButton onClick={() => setLightbox(false)} aria-label="Close full screen" className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] sm:top-4 sm:right-4">
                  <X className="w-6 h-6" />
                </GlassButton>
                {images.length > 1 && (
                  <>
                    <GlassButton
                      onClick={(e) => { e.stopPropagation(); go(-1); }}
                      aria-label="Previous image"
                      className="hidden sm:block absolute left-4 md:left-8 top-1/2 -translate-y-1/2 p-3"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </GlassButton>
                    <GlassButton
                      onClick={(e) => { e.stopPropagation(); go(1); }}
                      aria-label="Next image"
                      className="hidden sm:block absolute right-4 md:right-8 top-1/2 -translate-y-1/2 p-3"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </GlassButton>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
