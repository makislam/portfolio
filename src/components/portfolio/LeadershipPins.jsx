import React, { Suspense, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ArrowUpRight, Play, Pause } from 'lucide-react';
import LatteInvite from '@/components/portfolio/LatteInvite';
import RaceList from '@/components/portfolio/RaceList';
import { useAudio, formatTime } from '@/components/audio/AudioPlayer';

// Pinboard of leadership & community roles. Each pin opens a card with photos and details.
// `photos` are full-size paths in /public; the pin face uses the first photo, or `Icon` if none.
export default function LeadershipPins({ items }) {
  const [openIndex, setOpenIndex] = useState(null);
  const open = openIndex === null ? null : items[openIndex];

  return (
    <>
      {/* Board */}
      <div
        className="relative rounded-3xl border border-ivory-dark dark:border-slate-700 bg-ivory-light dark:bg-slate-900 px-4 py-10 md:px-10 md:py-14 shadow-inner overflow-hidden"
        style={{
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      >
        <div className="absolute inset-0 bg-ivory-light/90 dark:bg-slate-900/90 pointer-events-none" />
        <div className="relative flex flex-wrap justify-center gap-x-6 gap-y-10 md:gap-x-6">
          {items.map((item, i) => (
            <motion.button
              key={item.title}
              onClick={() => setOpenIndex(i)}
              initial={{ opacity: 0, scale: 0.6, rotate: item.tilt ?? 0 }}
              whileInView={{ opacity: 1, scale: 1, rotate: item.tilt ?? 0 }}
              viewport={{ once: true }}
              whileHover={{ scale: 1.08, rotate: 0, y: -4 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: i * 0.06 }}
              className="group flex w-32 md:w-40 flex-col items-center text-center focus:outline-none"
              aria-label={`${item.title}: view details`}
            >
              <Pin item={item} />
              <span className="mt-3 text-sm font-medium leading-snug text-slate-900 dark:text-ivory-light group-hover:text-accent transition-colors">
                {item.short ?? item.title}
              </span>
              <span className="text-xs text-cloud-dark dark:text-cloud-light">{item.dates}</span>
            </motion.button>
          ))}
        </div>
        <p className="relative mt-10 text-center text-xs tracking-wide text-cloud dark:text-cloud-light">
          Tap a pin to open it
        </p>
      </div>

      <LeadershipDetail item={open} onClose={() => setOpenIndex(null)} />
    </>
  );
}

// Popup with photos, videos and details for one role, laid out like the project popup:
// media on the left and details on the right on laptops, a full-screen sheet on phones.
// Shared by the pinboard and the landscape.
export function LeadershipDetail({ item, onClose }) {
  // Photos and YouTube videos share one collage. Videos use YouTube's own thumbnail.
  const photos = [
    ...(item?.photos ?? []).map((src) => ({ key: src, src, kind: 'photo' })),
    ...(item?.videos ?? []).map((v) => ({
      key: `yt-${v.id}`,
      src: `https://i.ytimg.com/vi/${v.id}/sddefault.jpg`,
      ratio: 16 / 9,
      kind: 'video',
      ...v,
    })),
  ];
  // null = collage of everything; a number = that photo or video on its own.
  const [focus, setFocus] = useState(null);
  // An item with a `game` can switch the whole card into a wide game view.
  const [playing, setPlaying] = useState(false);
  const card = useRef(null);
  const play = (on) => {
    setPlaying(on);
    card.current?.scrollIntoView({ block: 'start' });
  };

  useEffect(() => setPlaying(false), [item?.title]);

  // Start downloading the card's game as soon as the card opens, so it's ready (or close to
  // it) by the time someone presses play. Failures are ignored; the button retries the load.
  useEffect(() => {
    item?.game?.preload?.().catch(() => {});
  }, [item?.title]);

  useEffect(() => setFocus(photos.length === 1 ? 0 : null), [item?.title, photos.length]);

  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (playing) setPlaying(false);
      else if (focus !== null && photos.length > 1) setFocus(null);
      else onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [item, focus, playing, photos.length, onClose]);

  const ease = [0.22, 1, 0.36, 1];

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="fixed inset-0 z-[70] overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
        >
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/70 backdrop-blur-md" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="fixed z-[75] right-3 top-[max(0.75rem,env(safe-area-inset-top))] sm:right-7 sm:top-7 lg:hidden p-2.5 rounded-full bg-black/35 hover:bg-black/55 text-white backdrop-blur-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="min-h-full flex items-start lg:items-center justify-center p-0 sm:p-4 lg:p-6">
            <motion.div
              ref={card}
              initial={{ opacity: 0, y: 60, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ duration: 0.5, ease }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full min-h-[100dvh] sm:min-h-0 bg-ivory-light dark:bg-slate-900 sm:rounded-[1.75rem] overflow-hidden shadow-2xl ring-1 ring-black/5 dark:ring-white/10 ${
                playing
                  ? 'max-w-6xl flex flex-col'
                  : photos.length
                  ? 'max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:h-[min(40rem,calc(100dvh-3rem))]'
                  : 'max-w-xl lg:max-h-[calc(100dvh-3rem)] lg:flex lg:flex-col'
              }`}
            >
              {playing ? (
                <GameView item={item} onBack={() => play(false)} onClose={onClose} />
              ) : (
              <>
              {/* Photo stage: every photo at once as a collage; click one to see it on its own.
                  Roles without photos or videos open as the details card alone. */}
              {photos.length > 0 && (
              <div className={`relative overflow-hidden min-h-0 ${photos.length ? 'bg-slate-950' : `bg-gradient-to-br ${item.gradient}`}`}>
                {photos.length > 0 && (
                  <img src={photos[0].src} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-3xl opacity-50 saturate-150" />
                )}
                <div className="relative h-[52svh] min-h-[18rem] sm:h-[56vh] lg:h-full">
                  {photos.length === 0 ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      {item.logo ? (
                        <img src={item.logo} alt={`${item.title} logo`} className="h-36 w-36 md:h-48 md:w-48 rounded-3xl object-cover shadow-2xl" />
                      ) : (
                        <item.Icon className="w-20 h-20 text-white/90" strokeWidth={1.5} />
                      )}
                    </div>
                  ) : (
                    <AnimatePresence initial={false} mode="wait">
                      {focus === null ? (
                        <motion.div
                          key="collage"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="absolute inset-0 px-3 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))] pb-3 sm:p-8 lg:p-10"
                        >
                          <Collage photos={photos} onOpen={setFocus} />
                        </motion.div>
                      ) : (
                        <motion.div
                          key={`photo-${focus}`}
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.3, ease }}
                          onClick={() => photos.length > 1 && setFocus(null)}
                          className="absolute inset-0 flex items-center justify-center px-3 pt-[max(3.75rem,calc(env(safe-area-inset-top)+3rem))] pb-3 sm:p-10"
                        >
                          {photos[focus].kind === 'video' ? (
                            <div className="w-full max-h-full aspect-video" onClick={(e) => e.stopPropagation()}>
                              <iframe
                                src={`https://www.youtube-nocookie.com/embed/${photos[focus].id}?autoplay=1&rel=0`}
                                title={photos[focus].title}
                                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                                allowFullScreen
                                className="h-full w-full rounded-xl shadow-2xl bg-black"
                              />
                            </div>
                          ) : (
                            <img
                              src={photos[focus].src}
                              alt={item.title}
                              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
                            />
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  )}

                  {photos.length > 1 && focus !== null && (
                    <button
                      type="button"
                      onClick={() => setFocus(null)}
                      className="absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-1.5 pl-2 pr-3.5 py-1.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md text-white text-sm transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" /> {item.videos?.length ? 'All photos and videos' : 'All photos'}
                    </button>
                  )}
                </div>
              </div>
              )}

              {/* Details */}
              <div className="relative flex flex-col flex-1 min-h-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="hidden lg:block absolute top-5 right-5 z-10 p-2 rounded-full text-cloud-dark hover:text-slate-900 hover:bg-ivory dark:text-cloud-light dark:hover:text-ivory-light dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.15, ease }}
                  className="flex-1 min-h-0 lg:overflow-y-auto px-5 sm:px-10 lg:px-9 pt-7 sm:pt-8 lg:pt-10 pb-10"
                >
                  <p className="text-sm text-cloud-dark dark:text-cloud-light">{item.dates}</p>
                  <h3 className="mt-2 pr-10 text-3xl lg:text-[2rem] leading-tight font-light tracking-tight text-slate-900 dark:text-ivory-light">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-lg font-light text-slate-700 dark:text-ivory">{item.role}</p>
                  <p className="mt-4 text-[0.95rem] leading-relaxed text-cloud-dark dark:text-cloud-light">{item.description}</p>
                  {item.game && (
                    <LatteInvite eyebrow={item.game.eyebrow} title={item.game.button ?? 'Play'} subtitle={item.game.label} logo={item.game.Logo && <item.game.Logo />} onClick={() => play(true)} />
                  )}
                  {item.gear?.length > 0 && (
                    <div className="mt-7">
                      <p className="text-xs uppercase tracking-[0.25em] text-cloud dark:text-cloud mb-3">Setup</p>
                      <ul className="space-y-2">
                        {item.gear.map(({ name, role, Icon }) => (
                          <li
                            key={name}
                            className="flex items-center gap-4 rounded-xl border border-ivory-dark dark:border-slate-800 bg-ivory dark:bg-slate-800/60 px-3 py-2.5"
                          >
                            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-ivory-light dark:bg-slate-900">
                              <Icon className="h-9 w-9 text-slate-800 dark:text-ivory" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[0.95rem] font-medium leading-tight text-slate-900 dark:text-ivory-light">{name}</span>
                              <span className="block mt-0.5 text-sm text-cloud-dark dark:text-cloud-light">{role}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {item.embed && (
                    <iframe
                      title={item.title}
                      src={item.embed}
                      width="100%"
                      height="152"
                      loading="lazy"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      className="mt-6 rounded-xl border-0"
                    />
                  )}
                  {item.recordings?.length > 0 && (
                    <Recordings tracks={item.recordings} />
                  )}
                  {item.races?.length > 0 && <RaceList races={item.races} strava={item.strava} />}
                  {item.stats?.length > 0 && (
                    <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-ivory-dark dark:border-slate-800 py-5">
                      {item.stats.map(({ value, label }) => (
                        <div key={label}>
                          <dt className="sr-only">{label}</dt>
                          <dd className="text-3xl font-light tracking-tight text-slate-900 dark:text-ivory-light">{value}</dd>
                          <dd className="mt-1 text-sm leading-snug text-cloud-dark dark:text-cloud-light">{label}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {item.highlights?.map(({ heading, items }) => (
                    <div key={heading} className="mt-7">
                      <p className="text-xs uppercase tracking-[0.25em] text-cloud dark:text-cloud mb-3">{heading}</p>
                      <ul className="space-y-2.5">
                        {items.map(({ text, href, medal, logos }) => (
                          <li key={text} className={`flex gap-3 text-[0.95rem] leading-snug text-slate-800 dark:text-ivory ${medal || logos ? 'items-center' : ''}`}>
                            {logos ? (
                              <span className="flex w-[4.75rem] flex-shrink-0 gap-1">
                                {logos.map(({ src, dark }) => (
                                  <span
                                    key={src}
                                    className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg ring-1 ring-ivory-dark dark:ring-slate-700 ${dark ? 'bg-[#A31F34]' : 'bg-white'}`}
                                  >
                                    <img src={src} alt="" loading="lazy" className="h-full w-full object-contain p-1" />
                                  </span>
                                ))}
                              </span>
                            ) : medal ? (
                              <Medal kind={medal} className="h-11 w-5 flex-shrink-0" />
                            ) : (
                              <span aria-hidden="true" className="w-5 flex-shrink-0 pt-[0.6em]">
                                <span className="block h-px w-3 bg-accent dark:bg-accent-muted" />
                              </span>
                            )}
                            {href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group/link underline decoration-ivory-dark dark:decoration-slate-600 underline-offset-4 hover:text-accent hover:decoration-accent dark:hover:text-accent-muted transition-colors"
                              >
                                {text.slice(0, text.lastIndexOf(' ') + 1)}
                                {/* Last word and arrow kept together so the arrow never wraps alone */}
                                <span className="whitespace-nowrap">
                                  {text.slice(text.lastIndexOf(' ') + 1)}
                                  <ArrowUpRight className="inline-block ml-0.5 -mt-0.5 w-3.5 h-3.5 opacity-50 group-hover/link:opacity-100" />
                                </span>
                              </a>
                            ) : (
                              text
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </motion.div>
              </div>
              </>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// The card's game state: a slim header with a way back, then the game filling the card.
function GameView({ item, onBack, onClose }) {
  const Game = item.game.Component;
  return (
    <>
      <div className="flex items-center gap-3 border-b border-ivory-dark dark:border-slate-800 pl-3 pr-14 sm:pl-5 lg:pr-5 py-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-full pl-1.5 pr-3 py-1.5 text-sm text-slate-700 hover:bg-ivory dark:text-ivory dark:hover:bg-slate-800 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> {item.title}
        </button>
        <p className="flex-1 text-center text-sm font-medium tracking-wide text-slate-900 dark:text-ivory-light">
          {item.game.title}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="hidden lg:block p-2 rounded-full text-cloud-dark hover:text-slate-900 hover:bg-ivory dark:text-cloud-light dark:hover:text-ivory-light dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <Suspense fallback={<p className="py-24 text-center text-sm text-cloud-dark dark:text-cloud-light">Warming up…</p>}>
          <Game />
        </Suspense>
      </div>
    </>
  );
}

// Small drawings of real medals, ribbon colours taken from photos of the actual medals.
// Self-hosted recordings drawn to match the Spotify embed above them (152px, #535353,
// cover top-left, white play button bottom right). Playback goes through the site-wide
// player, so it keeps going (with controls in the corner) after the card closes.
function Recordings({ tracks }) {
  const audio = useAudio();

  return tracks.map((track) => {
    const active = audio.track?.src === track.src;
    const playing = active && audio.playing;
    const total = active ? audio.duration : track.duration;
    const progress = active && total ? (audio.time / total) * 100 : 0;
    const seek = (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      audio.seekTo(Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1) * total);
    };
    return (
      <div
        key={track.src}
        className="relative mt-2 flex h-[152px] gap-3 overflow-hidden rounded-xl bg-[#535353] p-3 font-sans text-white"
      >
        <img src={track.cover} alt="" className="h-24 w-24 flex-shrink-0 self-start rounded-lg object-cover shadow-[0_8px_24px_rgba(0,0,0,0.5)]" />
        <div className="flex min-w-0 flex-1 flex-col pt-6">
          <p className="truncate text-[15px] font-bold leading-tight">{track.title}</p>
          <p className="mt-2 truncate text-[13px] text-white/70">{track.subtitle}</p>
          <div className="mt-auto flex items-center gap-3 pb-0.5">
            {active ? (
              <>
                <span className="text-xs tabular-nums text-white/70">{formatTime(audio.time)}</span>
                <div
                  role="slider"
                  aria-label={`Seek ${track.title}`}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(total || 0)}
                  aria-valuenow={Math.round(audio.time)}
                  tabIndex={0}
                  onClick={seek}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') audio.seekTo(audio.time + 10);
                    if (e.key === 'ArrowLeft') audio.seekTo(audio.time - 10);
                  }}
                  className="relative h-4 flex-1 cursor-pointer"
                >
                  <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/30" />
                  <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white" style={{ width: `${progress}%` }} />
                </div>
              </>
            ) : (
              <span className="flex-1 text-sm text-white/70">{formatTime(total)}</span>
            )}
            <button
              type="button"
              onClick={() => audio.toggle(track)}
              aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {playing ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 translate-x-px fill-current" />}
            </button>
          </div>
        </div>
      </div>
    );
  });
}

const MEDALS = {
  // Lord Strathcona Medal: red and green striped ribbon, bronze medal.
  strathcona: { stripes: ['#B3263A', '#3F9B4F', '#B3263A', '#3F9B4F', '#B3263A'], widths: [3, 3, 2, 3, 3], metal: ['#E2A27A', '#9C5A35'] },
  // Air Cadet Service Medal: dark blue, orange and light blue ribbon, gilt medal, one bar.
  service: { stripes: ['#2A3F8F', '#E7932D', '#9FD3DF', '#E7932D', '#2A3F8F'], widths: [4, 2, 2, 2, 4], metal: ['#F3D27A', '#B88A2E'], bar: true },
};

function Medal({ kind, className }) {
  const m = MEDALS[kind];
  const total = m.widths.reduce((a, b) => a + b, 0);
  let x = 0;
  return (
    <svg viewBox="0 0 14 30" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`ribbon-${kind}`}>
          <path d="M0 0 H14 V14 L7 17 L0 14 Z" />
        </clipPath>
        <radialGradient id={`metal-${kind}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor={m.metal[0]} />
          <stop offset="100%" stopColor={m.metal[1]} />
        </radialGradient>
      </defs>
      <g clipPath={`url(#ribbon-${kind})`}>
        {m.stripes.map((c, i) => {
          const w = (m.widths[i] / total) * 14;
          const r = <rect key={i} x={x} y="0" width={w + 0.05} height="17" fill={c} />;
          x += w;
          return r;
        })}
      </g>
      {m.bar && <rect x="0.5" y="6" width="13" height="2" rx="0.6" fill={m.metal[0]} stroke={m.metal[1]} strokeWidth="0.4" />}
      <rect x="6" y="15.5" width="2" height="2.5" rx="0.6" fill={m.metal[1]} />
      <circle cx="7" cy="23.5" r="6" fill={`url(#metal-${kind})`} stroke={m.metal[1]} strokeWidth="0.6" />
      <circle cx="7" cy="23.5" r="4.4" fill="none" stroke={m.metal[1]} strokeOpacity="0.45" strokeWidth="0.4" />
    </svg>
  );
}

// Enamel-pin look: coloured metal ring, photo or icon face, glossy highlight, pushpin on top.
function Pin({ item, small = false }) {
  const size = small ? 'w-14 h-14' : 'w-28 h-28 md:w-32 md:h-32';
  const thumb = item.photos?.[0] && toThumb(item.photos[0]);
  return (
    <div className={`relative ${size} flex-shrink-0`}>
      {!small && (
        <span className="absolute -top-1.5 left-1/2 z-20 h-4 w-4 -translate-x-1/2 rounded-full bg-gradient-to-br from-red-400 to-red-700 shadow-md ring-1 ring-black/20" />
      )}
      <div className={`relative h-full w-full rounded-full bg-gradient-to-br ${item.gradient} p-[5px] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)]`}>
        <div className="relative h-full w-full overflow-hidden rounded-full ring-2 ring-white/70 dark:ring-white/30 bg-slate-800">
          {item.logo ? (
            <img
              src={item.logo}
              alt={`${item.title} logo`}
              loading="lazy"
              className="h-full w-full object-cover"
              style={{ transform: `scale(${item.logoScale ?? 1})` }}
            />
          ) : thumb ? (
            <picture>
              <source srcSet={thumb} type="image/webp" />
              <img
                src={item.photos[0]}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
                style={{ objectPosition: item.focus ?? 'center' }}
              />
            </picture>
          ) : (
            <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${item.gradient}`}>
              <item.Icon className={small ? 'w-6 h-6 text-white' : 'w-11 h-11 text-white'} strokeWidth={1.6} />
            </div>
          )}
          <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/35 via-transparent to-transparent" />
        </div>
      </div>
    </div>
  );
}

// Photos at their own shape, in rows of equal height (a justified layout), scaled
// as one block to fit the stage without cropping. Of every way to split the photos
// into rows, it uses the one that shows them largest and most evenly sized.
const GAP = 6;

function Collage({ photos, onOpen }) {
  const box = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ratios, setRatios] = useState({});

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Photo shapes are read from the images; videos already know theirs.
  const srcs = photos.filter((t) => !t.ratio).map((t) => t.src).join('|');
  useEffect(() => {
    let alive = true;
    photos.filter((t) => !t.ratio).forEach(({ src }) => {
      const img = new Image();
      img.onload = () => alive && setRatios((r) => ({ ...r, [src]: img.naturalWidth / img.naturalHeight }));
      img.src = toThumb(src) ?? src;
    });
    return () => {
      alive = false;
    };
  }, [srcs]); // eslint-disable-line react-hooks/exhaustive-deps

  const ratioOf = (t) => t.ratio ?? ratios[t.src] ?? 4 / 3;
  const { rows, width } = bestLayout(photos, ratioOf, size.w, size.h);

  return (
    <div ref={box} className="h-full w-full flex items-center justify-center">
      {width > 0 && (
        <div className="flex flex-col" style={{ gap: GAP, width }}>
          {rows.map((row, r) => (
            <div key={r} className="flex" style={{ gap: GAP }}>
              {row.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onOpen(photos.indexOf(t))}
                  aria-label={t.kind === 'video' ? `Play ${t.title}` : `Open photo ${photos.indexOf(t) + 1}`}
                  className="group relative min-w-0 overflow-hidden rounded-lg bg-slate-900 shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  style={{ flex: `${ratioOf(t)} 1 0%`, aspectRatio: ratioOf(t) }}
                >
                  {t.kind === 'video' ? (
                    <>
                      <img src={t.src} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg transition-transform group-hover:scale-110">
                        <Play className="h-4 w-4 sm:h-5 sm:w-5 translate-x-px fill-current" />
                      </span>
                      <span className="absolute bottom-1.5 left-2 right-2 text-left text-[0.7rem] sm:text-xs leading-tight text-white">
                        {t.year && <span className="font-medium">{t.year} </span>}
                        <span className="opacity-80">{t.label ?? t.title}</span>
                      </span>
                    </>
                  ) : (
                    <Photo
                      src={t.src}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Tries every split of the photos (in order) into rows and keeps the one that shows
// them largest, and most evenly, once fitted inside w x h. Returns the rows and width.
function bestLayout(photos, ratioOf, w, h) {
  if (!w || !h) return { rows: [photos], width: 0 };
  let best = { rows: [photos], width: 0, area: -1 };
  const n = photos.length;
  for (let mask = 0; mask < 1 << Math.max(0, n - 1); mask++) {
    const rows = [[photos[0]]];
    for (let i = 1; i < n; i++) {
      if (mask & (1 << (i - 1))) rows.push([photos[i]]);
      else rows[rows.length - 1].push(photos[i]);
    }
    // Row height for block width W: (W - gaps in row) / sum of ratios in row.
    const sums = rows.map((row) => row.reduce((t, src) => t + ratioOf(src), 0));
    const heightAt = (W) => rows.reduce((t, row, i) => t + (W - GAP * (row.length - 1)) / sums[i], 0) + GAP * (rows.length - 1);
    // Height grows linearly with width, so solve heightAt(W) = h directly.
    const slope = sums.reduce((t, s) => t + 1 / s, 0);
    const W = Math.min(w, w - (heightAt(w) - h) / slope);
    if (W <= 0) continue;
    // Score by the square root of each photo's area, so a layout of evenly sized
    // photos beats one huge photo next to a strip of tiny ones.
    const area = rows.reduce((t, row, i) => {
      const rowH = (W - GAP * (row.length - 1)) / sums[i];
      return t + row.reduce((u, src) => u + rowH * Math.sqrt(ratioOf(src)), 0);
    }, 0);
    if (area > best.area) best = { rows, width: W, area };
  }
  return best;
}

// Gallery photos load their small WebP thumbnail first, falling back to the original.
function Photo({ src, className, style }) {
  const thumb = toThumb(src);
  return (
    <picture>
      {thumb && <source srcSet={thumb} type="image/webp" />}
      <img src={src} alt="" loading="lazy" draggable={false} className={className} style={style} />
    </picture>
  );
}

// /gallery/foo.jpg -> /gallery/thumb-foo.webp (matches the gallery's generated thumbnails).
// /about/coffee photos sit next to a WebP copy of the same name.
function toThumb(src) {
  if (src.startsWith('/about/coffee/') || src.startsWith('/about/running/')) return src.replace(/\.jpe?g$/, '.webp');
  if (!src.startsWith('/gallery/')) return null;
  const file = src.slice('/gallery/'.length);
  return `/gallery/thumb-${file.replace(/\.[^.]+$/, '')}.webp`;
}
