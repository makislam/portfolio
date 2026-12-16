import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, RotateCcw, RotateCw, Minus, X } from 'lucide-react';

// One <audio> for the whole site, so a recording keeps playing after its card closes or the
// page changes. Starting a track opens a mini player in the bottom-right corner that can be
// minimized to a small disc or closed (which stops playback).
const AudioContext = createContext(null);

export function useAudio() {
  return useContext(AudioContext);
}

export function AudioProvider({ children }) {
  const audioRef = useRef(null);
  const [track, setTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [minimized, setMinimized] = useState(false);

  // Play a track, or pause/resume it if it's the one already loaded.
  const toggle = useCallback(
    (next) => {
      const audio = audioRef.current;
      if (!audio) return;
      if (next && track?.src !== next.src) {
        audio.src = next.src;
        setTrack(next);
        setTime(0);
        setDuration(0);
        setMinimized(false);
        audio.play();
        return;
      }
      if (audio.paused) audio.play();
      else audio.pause();
    },
    [track],
  );

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const total = audio.duration || 0;
    audio.currentTime = Math.min(Math.max(seconds, 0), total || seconds);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setTrack(null);
    setPlaying(false);
    setTime(0);
    setDuration(0);
  }, []);

  const total = duration || track?.duration || 0;

  return (
    <AudioContext.Provider value={{ track, playing, time, duration: total, toggle, seekTo }}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
      />
      <AnimatePresence>
        {track && (
          <motion.div
            key="mini-player"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed z-[90] right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:right-6 sm:bottom-6"
          >
            {minimized ? (
              <MiniDisc track={track} playing={playing} progress={total ? time / total : 0} onExpand={() => setMinimized(false)} onToggle={() => toggle()} />
            ) : (
              <Panel
                track={track}
                playing={playing}
                time={time}
                total={total}
                onToggle={() => toggle()}
                onSeek={seekTo}
                onMinimize={() => setMinimized(true)}
                onClose={stop}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AudioContext.Provider>
  );
}

function Panel({ track, playing, time, total, onToggle, onSeek, onMinimize, onClose }) {
  const progress = total ? (time / total) * 100 : 0;
  const seekFromPointer = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    onSeek(Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1) * total);
  };

  return (
    <div
      role="region"
      aria-label="Audio player"
      className="w-[min(22rem,calc(100vw-1.5rem))] rounded-xl bg-[#535353] p-3 text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-white/10"
    >
      <div className="flex items-center gap-3">
        <img src={track.cover} alt="" className="h-12 w-12 flex-shrink-0 rounded-md object-cover shadow-md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-tight">{track.title}</p>
          <p className="mt-1 truncate text-xs text-white/70">{track.subtitle}</p>
        </div>
        <button type="button" onClick={onMinimize} aria-label="Minimize player" className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition-colors">
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" onClick={onClose} aria-label="Stop and close player" className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white transition-colors">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        role="slider"
        aria-label={`Seek ${track.title}`}
        aria-valuemin={0}
        aria-valuemax={Math.round(total)}
        aria-valuenow={Math.round(time)}
        tabIndex={0}
        onClick={seekFromPointer}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(time + 10);
          if (e.key === 'ArrowLeft') onSeek(time - 10);
        }}
        className="group relative mt-3 h-4 cursor-pointer"
      >
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/30" />
        <div className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white" style={{ width: `${progress}%` }} />
        <div
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{ left: `${progress}%` }}
        />
      </div>

      <div className="mt-1 flex items-center justify-between text-xs tabular-nums text-white/70">
        <span className="w-14">{formatTime(time)}</span>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => onSeek(time - 15)} aria-label="Back 15 seconds" className="relative rounded-full p-1.5 text-white/80 hover:text-white transition-colors">
            <RotateCcw className="h-5 w-5" />
            <span className="absolute inset-0 flex items-center justify-center pt-0.5 text-[7px] font-bold">15</span>
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={playing ? 'Pause' : 'Play'}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#535353]"
          >
            {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 translate-x-px fill-current" />}
          </button>
          <button type="button" onClick={() => onSeek(time + 15)} aria-label="Forward 15 seconds" className="relative rounded-full p-1.5 text-white/80 hover:text-white transition-colors">
            <RotateCw className="h-5 w-5" />
            <span className="absolute inset-0 flex items-center justify-center pt-0.5 text-[7px] font-bold">15</span>
          </button>
        </div>
        <span className="w-14 text-right">{formatTime(total)}</span>
      </div>
    </div>
  );
}

// Minimized: the cover with a progress ring. Tap the cover to expand, or the small button to play/pause.
function MiniDisc({ track, playing, progress, onExpand, onToggle }) {
  const r = 29;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-16 w-16">
      <button type="button" onClick={onExpand} aria-label={`Expand player: ${track.title}`} className="block h-16 w-16 rounded-full shadow-[0_8px_28px_rgba(0,0,0,0.45)]">
        <img src={track.cover} alt="" className="h-16 w-16 rounded-full object-cover" />
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-16 w-16 -rotate-90" aria-hidden="true">
          <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="3" />
          <circle cx="32" cy="32" r={r} fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
        </svg>
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="absolute -bottom-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black shadow-md transition-transform hover:scale-105"
      >
        {playing ? <Pause className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 translate-x-px fill-current" />}
      </button>
    </div>
  );
}

export function formatTime(seconds) {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
