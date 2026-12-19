import React, { createContext, lazy, Suspense, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ListMusic, Minus, Music, Pause, Play, SkipBack, SkipForward, SlidersHorizontal, X } from 'lucide-react';
import { SONGS, GOSPEL } from '@/data/playlist';
import WAVEFORMS from '@/data/waveforms.json';
import { DEFAULT_EQ, applyEq, clamp, createEngine } from './eq';

// The site's music player. One player for the whole site, so audio keeps going after a card
// closes or the page changes. It sits in the bottom-right corner: a small "on repeat" tab that
// pops out into a panel with the track, a waveform, transport and a playlist. Its EQ button
// opens the full mixing desk.
//
// Two backends:
//   file    – the <audio> element below, routed through the EQ (src/components/audio/eq.js)
//   youtube – a YouTube player kept off screen (audio only). Its audio stays inside YouTube's iframe,
//             so the EQ can't reach it.
// The full EQ desk (MixerEq) opens over the page from the panel, or inside the church card.

const MixerEq = lazy(() => import('@/components/portfolio/MixerEq'));

const AudioContext = createContext(null);

export function useAudio() {
  return useContext(AudioContext);
}

const AUDIO_FILE = /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|webm|mp4|aiff?)$/i;

// Decodes a local file and measures its loudness in 200 slices (0-100), for the waveform.
async function filePeaks(file) {
  try {
    if (file.size > 150 * 1024 * 1024) return null;
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const audio = await new AC(1, 1, 44100).decodeAudioData(await file.arrayBuffer());
    const ch = audio.getChannelData(0);
    const N = 200;
    const size = Math.max(1, Math.floor(ch.length / N));
    const peaks = Array.from({ length: N }, (_, i) => {
      let sum = 0;
      let max = 0;
      for (let j = i * size; j < (i + 1) * size; j += 4) {
        const v = Math.abs(ch[j] || 0);
        sum += v * v;
        if (v > max) max = v;
      }
      return Math.sqrt(sum / (size / 4)) * 0.7 + max * 0.3;
    });
    const top = [...peaks].sort((x, y) => x - y)[Math.floor(N * 0.98)] || 1;
    return peaks.map((v) => Math.min(100, Math.round((v / top) * 100)));
  } catch {
    return null;
  }
}

// Loads YouTube's IFrame API the first time a song is played.
let ytApi = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApi) {
    ytApi = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => {
        ytApi = null;
        reject(new Error('YouTube unavailable'));
      };
      document.head.appendChild(s);
    });
  }
  return ytApi;
}

export function AudioProvider({ children }) {
  const audioRef = useRef(null);
  const engineRef = useRef(null);
  const ytHost = useRef(null);
  const yt = useRef({ player: null, ready: false, want: null });
  const objectUrl = useRef(null);

  const [track, setTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRateState] = useState(1);
  const [eq, setEqState] = useState(DEFAULT_EQ);
  const [error, setError] = useState(null);
  // 'closed': the tab; 'mini': cover only; 'open': the panel.
  const [view, setView] = useState('closed');
  const [section, setSection] = useState(null); // 'list' | 'eq' | null
  const [deskOpen, setDeskOpen] = useState(false);

  // Latest values for callbacks that outlive a render (YouTube events, audio events).
  const live = useRef({});
  live.current = { ...live.current, rate, time, eq };
  const stepRef = useRef(() => {});

  // The EQ graph is built the first time a file plays (or the desk opens), inside a click,
  // so the browser lets its AudioContext start.
  const getEngine = useCallback(() => {
    if (!engineRef.current && audioRef.current) {
      try {
        engineRef.current = createEngine(audioRef.current);
        applyEq(engineRef.current, live.current.eq, true);
      } catch {
        engineRef.current = null;
      }
    }
    const e = engineRef.current;
    if (e?.ctx.state === 'suspended') e.ctx.resume().catch(() => {});
    return e;
  }, []);

  useEffect(() => {
    if (engineRef.current) applyEq(engineRef.current, eq);
  }, [eq]);

  const setEq = useCallback((patch) => setEqState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) })), []);

  const onYtState = useCallback((ev) => {
    if (live.current.track?.kind !== 'youtube') return;
    const { PlayerState } = window.YT;
    const p = yt.current.player;
    if (ev.data === PlayerState.PLAYING) {
      setPlaying(true);
      setDuration(p.getDuration() || 0);
      if (p.getPlaybackRate() !== live.current.rate) p.setPlaybackRate(live.current.rate);
    } else if (ev.data === PlayerState.PAUSED || ev.data === PlayerState.CUED) {
      setPlaying(false);
    } else if (ev.data === PlayerState.ENDED) {
      setPlaying(false);
      stepRef.current(1);
    }
  }, []);

  const ytLoad = useCallback(
    async (t, autoplay) => {
      const st = yt.current;
      st.want = { id: t.youtubeId, play: autoplay };
      let YT;
      try {
        YT = await loadYouTubeApi();
      } catch {
        setError("YouTube couldn't be reached.");
        return;
      }
      if (live.current.track?.id !== t.id) return;
      if (st.player) {
        if (!st.ready) return; // onReady picks up st.want
        if (autoplay) st.player.loadVideoById(t.youtubeId);
        else st.player.cueVideoById(t.youtubeId);
        return;
      }
      // The host lives in the panel, which mounts with the track.
      for (let i = 0; !ytHost.current && i < 60; i++) await new Promise((r) => requestAnimationFrame(r));
      if (!ytHost.current || st.player) return;
      const mount = document.createElement('div');
      ytHost.current.replaceChildren(mount);
      st.player = new YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        videoId: t.youtubeId,
        playerVars: { playsinline: 1, controls: 0, rel: 0, iv_load_policy: 3, disablekb: 1 },
        events: {
          onReady: () => {
            st.ready = true;
            st.player.setPlaybackRate(live.current.rate);
            const want = st.want;
            if (!want) return;
            if (want.id !== t.youtubeId) {
              if (want.play) st.player.loadVideoById(want.id);
              else st.player.cueVideoById(want.id);
            } else if (want.play) st.player.playVideo();
          },
          onStateChange: onYtState,
          onError: () => {
            setPlaying(false);
            setError("This video can't be played here. Try it on YouTube.");
          },
        },
      });
    },
    [onYtState],
  );

  const ytPause = () => {
    const st = yt.current;
    if (st.want) st.want.play = false;
    if (st.ready) st.player.pauseVideo();
  };

  // Load a track. `reveal` pops the panel open if it was closed; otherwise it shows as the cover.
  const load = useCallback(
    (t, autoplay = true, { reveal = true } = {}) => {
      const audio = audioRef.current;
      if (!audio) return;
      setError(null);
      setTime(0);
      setDuration(t.duration || 0);
      setPlaying(false);
      live.current.track = t;
      setTrack(t);
      if (autoplay) setView((v) => (v !== 'closed' ? v : reveal ? 'open' : 'mini'));
      if (t.kind === 'youtube') {
        audio.pause();
        ytLoad(t, autoplay);
      } else {
        ytPause();
        getEngine();
        audio.src = t.src;
        audio.defaultPlaybackRate = audio.playbackRate = live.current.rate;
        if (autoplay) audio.play().catch(() => {});
      }
    },
    [getEngine, ytLoad],
  );

  // Play a track, or pause/resume the one already loaded.
  const toggle = useCallback(
    (next) => {
      const cur = live.current.track;
      if (next && cur?.id !== next.id) return load(next, true);
      if (!cur) return undefined;
      if (cur.kind === 'youtube') {
        const st = yt.current;
        if (!st.ready) return ytLoad(cur, !st.want?.play);
        if (st.player.getPlayerState() === window.YT.PlayerState.PLAYING) st.player.pauseVideo();
        else st.player.playVideo();
      } else {
        const audio = audioRef.current;
        if (audio.paused) {
          getEngine();
          audio.play().catch(() => {});
        } else audio.pause();
      }
      return undefined;
    },
    [getEngine, load, ytLoad],
  );

  const seekTo = useCallback((seconds) => {
    const cur = live.current.track;
    if (!cur) return;
    const s = Math.max(0, seconds);
    if (cur.kind === 'youtube') {
      if (yt.current.ready) yt.current.player.seekTo(s, true);
    } else {
      const audio = audioRef.current;
      audio.currentTime = Math.min(s, audio.duration || s);
    }
    setTime(s);
  }, []);

  // Next/previous within the track's own list (songs or gospel sharings), wrapping round.
  const step = useCallback(
    (dir) => {
      const cur = live.current.track;
      const list = cur?.list === 'gospel' ? GOSPEL : SONGS;
      const i = list.findIndex((x) => x.id === cur?.id);
      load(i < 0 ? list[0] : list[(i + dir + list.length) % list.length], true, { reveal: false });
    },
    [load],
  );
  stepRef.current = step;
  const prev = useCallback(() => (live.current.time > 3 ? seekTo(0) : step(-1)), [seekTo, step]);

  const setRate = useCallback((r) => {
    live.current.rate = r;
    setRateState(r);
    const audio = audioRef.current;
    if (audio) audio.defaultPlaybackRate = audio.playbackRate = r;
    if (yt.current.ready) yt.current.player.setPlaybackRate(r);
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    const st = yt.current;
    try {
      st.player?.destroy();
    } catch {
      /* already gone */
    }
    Object.assign(st, { player: null, ready: false, want: null });
    ytHost.current?.replaceChildren();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    live.current.track = null;
    setTrack(null);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setError(null);
    setView('closed');
    setSection(null);
  }, []);

  // A file from the visitor's own computer. It never leaves the browser.
  const playFile = useCallback(
    (file, opts) => {
      if (!file) return;
      if (!/^(audio|video)\//.test(file.type) && !AUDIO_FILE.test(file.name)) {
        setError('That isn’t an audio file. Try an MP3, WAV, M4A or similar.');
        return;
      }
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      const src = URL.createObjectURL(file);
      objectUrl.current = src;
      const t = { id: `file:${src}`, kind: 'file', list: 'local', title: file.name.replace(/\.[^.]+$/, ''), subtitle: 'Your file', src, cover: null };
      load(t, true, opts);
      // Measure its real waveform in the background.
      filePeaks(file).then((peaks) => {
        if (!peaks || live.current.track?.id !== t.id) return;
        live.current.track = { ...live.current.track, peaks };
        setTrack(live.current.track);
      });
    },
    [load],
  );

  const cue = useCallback((t) => load(t, false), [load]);
  const play = useCallback((t, opts) => load(t, true, opts), [load]);

  // YouTube doesn't fire time updates, so poll while a song plays.
  useEffect(() => {
    if (!playing || track?.kind !== 'youtube') return undefined;
    const id = setInterval(() => {
      const p = yt.current.player;
      if (yt.current.ready && p.getCurrentTime) setTime(p.getCurrentTime());
    }, 250);
    return () => clearInterval(id);
  }, [playing, track]);

  const total = duration || track?.duration || 0;

  const value = useMemo(
    () => ({
      track,
      playing,
      time,
      duration: total,
      rate,
      error,
      eq,
      toggle,
      play,
      cue,
      playFile,
      seekTo,
      next: () => step(1),
      prev,
      setRate,
      setEq,
      getEngine,
      openDesk: () => setDeskOpen(true),
    }),
    [track, playing, time, total, rate, error, eq, toggle, play, cue, playFile, seekTo, step, prev, setRate, setEq, getEngine],
  );

  const panelMounted = view === 'open' || !!track;

  return (
    <AudioContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => live.current.track?.kind !== 'youtube' && setPlaying(true)}
        onPause={() => live.current.track?.kind !== 'youtube' && setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          if (live.current.track?.list !== 'local') stepRef.current(1);
        }}
        onError={(e) => {
          if (live.current.track?.kind === 'file' && e.currentTarget.getAttribute('src')) {
            setPlaying(false);
            setError("That file couldn't be played. Try an MP3, WAV, M4A or similar.");
          }
        }}
        onTimeUpdate={(e) => live.current.track?.kind !== 'youtube' && setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => live.current.track?.kind !== 'youtube' && setDuration(e.currentTarget.duration)}
      />

      <div
        className="fixed z-[90] right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:right-6 sm:bottom-6"
      >
        {panelMounted && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={
              view === 'open'
                ? { opacity: 1, y: 0, scale: 1, visibility: 'visible' }
                : { opacity: 0, y: 16, scale: 0.97, transitionEnd: { visibility: 'hidden' } }
            }
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'bottom right' }}
            className={`absolute bottom-0 right-0 ${view === 'open' ? '' : 'pointer-events-none'}`}
          >
            <Panel
              track={track}
              playing={playing}
              time={time}
              total={total}
              rate={rate}
              error={error}
              section={section}
              setSection={setSection}
              ytHost={ytHost}
              onToggle={() => toggle()}
              onPlay={(t) => (t.id === track?.id ? toggle() : load(t, true))}
              onPrev={prev}
              onNext={() => step(1)}
              onRate={() => setRate(rate === 2 ? 1 : 2)}
              onSeek={seekTo}
              onDesk={() => setDeskOpen(true)}
              onMinimize={() => setView(track ? 'mini' : 'closed')}
              onClose={track ? stop : () => setView('closed')}
            />
          </motion.div>
        )}
        {view !== 'open' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {track ? (
              <MiniCover track={track} playing={playing} progress={total ? time / total : 0} onExpand={() => setView('open')} onToggle={() => toggle()} />
            ) : (
              <Launcher
                onOpen={() => {
                  setSection('list');
                  setView('open');
                }}
              />
            )}
          </motion.div>
        )}
      </div>

      <DeskOverlay open={deskOpen} track={track} onClose={() => setDeskOpen(false)} />
    </AudioContext.Provider>
  );
}

// ---------------------------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------------------------

const iconBtn =
  'inline-flex items-center justify-center rounded-full text-cloud-dark hover:text-slate-900 hover:bg-ivory dark:text-cloud-light dark:hover:text-ivory-light dark:hover:bg-slate-700/60 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/60';
const toggleBtn = (on) => `${iconBtn} h-9 w-9 ${on ? '!text-accent bg-accent/10 dark:bg-accent/15 hover:bg-accent/15' : ''}`;

function Cover({ track, className = '' }) {
  if (track?.cover) return <img src={track.cover} alt="" loading="lazy" className={`object-cover ${className}`} />;
  return (
    <span aria-hidden="true" className={`flex items-center justify-center bg-gradient-to-br from-accent-muted to-accent text-ivory-light ${className}`}>
      <Music className="h-1/2 w-1/2" strokeWidth={1.5} />
    </span>
  );
}

// Three bouncing bars over the cover of whatever is playing.
function PlayingBars({ className = '' }) {
  return (
    <span aria-hidden="true" className={`flex items-end gap-[2px] ${className}`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="eq-bar w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * -0.35}s` }} />
      ))}
    </span>
  );
}

function Panel({
  track,
  playing,
  time,
  total,
  rate,
  error,
  section,
  setSection,
  ytHost,
  onToggle,
  onPlay,
  onPrev,
  onNext,
  onRate,
  onSeek,
  onDesk,
  onMinimize,
  onClose,
}) {
  const listOpen = section === 'list';

  return (
    <div
      role="region"
      aria-label="Music player"
      className="flex w-[min(23rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5.5rem)] sm:max-h-[calc(100dvh-8rem)] flex-col overflow-hidden rounded-[1.5rem] border border-ivory-dark bg-ivory-light/95 text-slate-900 shadow-[0_20px_60px_rgba(25,25,25,0.22)] backdrop-blur-xl dark:border-slate-700 dark:bg-slate-800/95 dark:text-ivory-light"
    >
      <div className="flex-shrink-0 px-4 pb-4 pt-4">
        <div className="flex items-center gap-3">
          <Cover track={track} className="h-14 w-14 flex-shrink-0 rounded-xl shadow-md" />
          <div className="min-w-0 flex-1">
            <p className="text-[0.65rem] uppercase tracking-[0.25em] text-accent">{track ? (playing ? 'Now playing' : 'Paused') : 'On repeat'}</p>
            <p className="mt-0.5 truncate text-[15px] font-medium leading-tight">{track ? track.title : 'Nothing playing'}</p>
            <p className="mt-0.5 truncate text-xs text-cloud-dark dark:text-cloud-light">{track ? track.subtitle : 'Pick something from the list'}</p>
          </div>
          <div className="-mr-1 -mt-5 flex flex-shrink-0 self-start">
            <button type="button" onClick={onMinimize} aria-label="Minimize player" className={`${iconBtn} h-8 w-8`}>
              <Minus className="h-4 w-4" />
            </button>
            <button type="button" onClick={onClose} aria-label={track ? 'Stop and close player' : 'Close player'} className={`${iconBtn} h-8 w-8`}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* YouTube's player, kept off screen: songs are audio only. */}
        <div aria-hidden="true" className="pointer-events-none fixed -left-[9999px] top-0 h-[200px] w-[356px]">
          <div ref={ytHost} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
        </div>

        <Waveform track={track} time={time} total={total} onSeek={onSeek} />
        <div className="mt-1 flex justify-between text-[11px] tabular-nums text-cloud-dark dark:text-cloud-light">
          <span>{formatTime(time)}</span>
          <span>{formatTime(total)}</span>
        </div>

        <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center">
          <div>
            <button
              type="button"
              onClick={onRate}
              aria-pressed={rate === 2}
              aria-label={`Playback speed ${rate}x`}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/60 ${
                rate === 2
                  ? 'border-accent bg-accent text-ivory-light'
                  : 'border-ivory-dark text-cloud-dark hover:border-accent hover:text-accent dark:border-slate-700 dark:text-cloud-light'
              }`}
            >
              {rate}×
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={onPrev} aria-label="Previous" className={`${iconBtn} h-10 w-10`}>
              <SkipBack className="h-[18px] w-[18px] fill-current" />
            </button>
            <button
              type="button"
              onClick={track ? onToggle : () => onPlay(SONGS[0])}
              aria-label={playing ? 'Pause' : 'Play'}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-ivory-light shadow-lg shadow-accent/30 outline-none transition hover:brightness-105 active:scale-95 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
            >
              {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 translate-x-px fill-current" />}
            </button>
            <button type="button" onClick={onNext} aria-label="Skip" className={`${iconBtn} h-10 w-10`}>
              <SkipForward className="h-[18px] w-[18px] fill-current" />
            </button>
          </div>
          <div className="flex justify-end gap-0.5">
            <button type="button" onClick={onDesk} aria-label="Open the mixing desk" title="EQ · mixing desk" className={toggleBtn(false)}>
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={() => setSection(listOpen ? null : 'list')} aria-pressed={listOpen} aria-label="Playlist" title="Playlist" className={toggleBtn(listOpen)}>
              <ListMusic className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
        {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>

      <AnimatePresence initial={false}>
        {listOpen && (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-ivory-dark bg-ivory/60 dark:border-slate-700 dark:bg-slate-900/30"
          >
            <Playlist current={track} playing={playing} onPlay={onPlay} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Waveform peaks (0-100) for a track: measured from the audio for the recordings (precomputed
// in src/data/waveforms.json) and for local files (decoded when loaded). YouTube's audio can't
// be read, so songs get a smooth stand-in shape seeded from the video, the same every time.
function usePeaks(track) {
  return useMemo(() => {
    if (!track) return Array.from({ length: 120 }, () => 6);
    if (track.peaks) return track.peaks;
    if (WAVEFORMS[track.src]) return WAVEFORMS[track.src];
    let h = 2166136261;
    for (let i = 0; i < track.id.length; i++) h = Math.imul(h ^ track.id.charCodeAt(i), 16777619);
    const rand = () => {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
    const N = 180;
    const [a, b, c] = [rand() * 6, rand() * 6, 3 + rand() * 3];
    const raw = Array.from({ length: N }, (_, i) => {
      const x = i / (N - 1);
      const swell = 0.55 + 0.3 * Math.sin(x * Math.PI * c + a) + 0.15 * Math.sin(x * 23 + b);
      const fade = Math.min(1, x / 0.04, (1 - x) / 0.06);
      return clamp(swell * (0.75 + rand() * 0.5), 0.05, 1) * fade;
    });
    return raw.map((v, i) => Math.round(((raw[i - 1] ?? v) + v * 2 + (raw[i + 1] ?? v)) * 25));
  }, [track]);
}

// A full, mirrored waveform. The played part fills in with the accent; hover shows where a
// click will land. Click or drag to seek; arrow keys skip 5 seconds.
function Waveform({ track, time, total, onSeek }) {
  const peaks = usePeaks(track);
  const ref = useRef(null);
  const dragging = useRef(false);
  const [hover, setHover] = useState(null);
  const clipId = `wave${useId().replace(/:/g, '')}`;
  const W = 1000;
  const H = 64;
  const mid = H / 2;

  const path = useMemo(() => {
    const n = peaks.length;
    const pts = peaks.map((v, i) => [(i / (n - 1)) * W, Math.max(0.8, (v / 100) * (mid - 2))]);
    const top = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${(mid - y).toFixed(1)}`).join('');
    const bottom = pts
      .slice()
      .reverse()
      .map(([x, y]) => `L${x.toFixed(1)},${(mid + y).toFixed(1)}`)
      .join('');
    return `${top}${bottom}Z`;
  }, [peaks, mid]);

  const fraction = (x) => {
    const r = ref.current.getBoundingClientRect();
    return clamp((x - r.left) / r.width, 0, 1);
  };
  const progress = total ? clamp(time / total, 0, 1) : 0;
  const disabled = !track;

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatTime(time)} of ${formatTime(total)}`}
      onPointerDown={(e) => {
        if (disabled) return;
        dragging.current = true;
        ref.current.setPointerCapture(e.pointerId);
        onSeek(fraction(e.clientX) * total);
      }}
      onPointerMove={(e) => {
        if (disabled) return;
        const f = fraction(e.clientX);
        if (e.pointerType === 'mouse') setHover(f);
        if (dragging.current) onSeek(f * total);
      }}
      onPointerLeave={() => setHover(null)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') onSeek(time + 5);
        else if (e.key === 'ArrowLeft') onSeek(time - 5);
        else return;
        e.preventDefault();
      }}
      className={`relative mt-4 h-16 touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <clipPath id={`${clipId}p`}>
            <rect x="0" y="0" width={progress * W} height={H} />
          </clipPath>
          <clipPath id={`${clipId}h`}>
            <rect x={Math.min(progress, hover ?? 0) * W} y="0" width={Math.abs((hover ?? progress) - progress) * W} height={H} />
          </clipPath>
        </defs>
        <path d={path} className="fill-cloud-light/70 dark:fill-slate-700" />
        {hover != null && <path d={path} clipPath={`url(#${clipId}h)`} className="fill-accent/35" />}
        <path d={path} clipPath={`url(#${clipId}p)`} className="fill-accent" />
      </svg>
      {!disabled && (
        <span
          className="pointer-events-none absolute -bottom-0.5 -top-0.5 w-[2px] -translate-x-1/2 rounded-full bg-slate-900 dark:bg-ivory-light"
          style={{ left: `${progress * 100}%` }}
        />
      )}
      {hover != null && (
        <span
          className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] tabular-nums text-ivory-light dark:bg-ivory-light dark:text-slate-900"
          style={{ left: `${clamp(hover, 0.05, 0.95) * 100}%` }}
        >
          {formatTime(hover * total)}
        </span>
      )}
    </div>
  );
}

// The playlist, laid out like the back of a record sleeve: side A is the songs, side B the gospel
// sharings, folded away until opened (or while one of them is playing).
function Playlist({ current, playing, onPlay }) {
  const [sideB, setSideB] = useState(current?.list === 'gospel');
  return (
    <div className="pb-2">
      <SideHeader side="A" title="On repeat" tracks={SONGS} />
      <TrackList tracks={SONGS} current={current} playing={playing} onPlay={onPlay} />
      <SideHeader side="B" title="Gospel sharing" tracks={GOSPEL} open={sideB} onToggle={() => setSideB((v) => !v)} />
      <AnimatePresence initial={false}>
        {sideB && (
          <motion.div
            key="side-b"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <TrackList tracks={GOSPEL} current={current} playing={playing} onPlay={onPlay} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// "SIDE A  On repeat ········ 4 · 28:20". With onToggle it's the button that folds the side open.
function SideHeader({ side, title, tracks, open, onToggle }) {
  const total = tracks.reduce((sum, t) => sum + (t.duration || 0), 0);
  const inner = (
    <>
      <span className="font-mono text-[10px] font-semibold tracking-[0.22em] text-accent">SIDE {side}</span>
      <span className="text-[13px] font-medium text-slate-900 dark:text-ivory-light">{title}</span>
      <span aria-hidden="true" className="mb-[3px] min-w-4 flex-1 self-end border-b border-dotted border-cloud dark:border-slate-600" />
      <span className="font-mono text-[10px] tabular-nums text-cloud-dark dark:text-cloud-light">
        {tracks.length} · {formatTime(total)}
      </span>
      {onToggle && (
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 flex-shrink-0 text-cloud-dark transition-transform duration-300 group-hover:text-accent dark:text-cloud-light ${open ? 'rotate-180' : ''}`}
        />
      )}
    </>
  );
  const cls = 'flex w-full items-baseline gap-2.5 px-4 pb-2 pt-4 text-left';
  if (!onToggle) return <p className={cls}>{inner}</p>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`group ${cls} mt-1 border-t border-ivory-dark outline-none transition-colors hover:bg-ivory-dark/40 focus-visible:bg-ivory-dark/40 dark:border-slate-700/70 dark:hover:bg-slate-700/30 dark:focus-visible:bg-slate-700/30 ${open ? '' : 'pb-4'}`}
    >
      {inner}
    </button>
  );
}

function TrackList({ tracks, current, playing, onPlay }) {
  return (
    <ol className="divide-y divide-ivory-dark/80 border-y border-ivory-dark/80 dark:divide-slate-700/60 dark:border-slate-700/60">
      {tracks.map((t, i) => {
        const active = current?.id === t.id;
        return (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onPlay(t)}
              aria-current={active ? 'true' : undefined}
              className={`group relative grid w-full grid-cols-[1.5rem_2.25rem_1fr_auto] items-center gap-3 px-4 py-2 text-left outline-none transition-colors focus-visible:bg-accent/10 ${
                active ? 'bg-accent/[0.07] dark:bg-accent/10' : 'hover:bg-ivory-light dark:hover:bg-slate-700/40'
              }`}
            >
              {/* the playing track gets a bar down its left edge */}
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-[3px] bg-accent transition-transform duration-300 origin-center ${active ? 'scale-y-100' : 'scale-y-0'}`}
              />
              <span className="flex h-4 items-center font-mono text-[11px] tabular-nums text-cloud-dark dark:text-cloud-light">
                {active && playing ? (
                  <PlayingBars className="h-3 text-accent" />
                ) : (
                  <>
                    <span className={`group-hover:hidden ${active ? 'text-accent' : ''}`}>{String(i + 1).padStart(2, '0')}</span>
                    <Play className="hidden h-3 w-3 fill-current text-accent group-hover:block" />
                  </>
                )}
              </span>
              <Cover track={t} className="block h-9 w-9 rounded-[4px] ring-1 ring-black/5 dark:ring-white/10" />
              <span className="min-w-0">
                <span className={`block truncate text-[13px] leading-snug ${active ? 'font-semibold text-accent' : 'font-medium text-slate-900 dark:text-ivory-light'}`}>
                  {t.title}
                </span>
                <span className="block truncate text-[11px] leading-snug text-cloud-dark dark:text-cloud-light">{t.subtitle}</span>
              </span>
              <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-accent' : 'text-cloud-dark dark:text-cloud-light'}`}>{formatTime(t.duration)}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------------------------
// Collapsed states
// ---------------------------------------------------------------------------------------------

const pill =
  'flex items-center rounded-full border border-ivory-dark bg-ivory-light/95 text-slate-800 shadow-lg backdrop-blur dark:border-slate-700 dark:bg-slate-800/95 dark:text-ivory-light';

function Launcher({ onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open music player"
      className={`${pill} gap-2.5 py-1.5 pl-1.5 pr-4 text-sm outline-none transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent/60`}
    >
      <span className="flex -space-x-2.5">
        {SONGS.slice(0, 3).map((s) => (
          <img key={s.id} src={s.cover} alt="" className="h-8 w-8 rounded-full object-cover ring-2 ring-ivory-light dark:ring-slate-800" />
        ))}
      </span>
      On repeat
    </button>
  );
}

function MiniCover({ track, playing, progress, onExpand, onToggle }) {
  const r = 21;
  const c = 2 * Math.PI * r;
  return (
    <div className={`${pill} gap-2 p-1`}>
      <button
        type="button"
        onClick={onExpand}
        aria-label={`Expand player: ${track.title}`}
        className="flex min-w-0 items-center gap-2.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <span className="relative h-11 w-11 flex-shrink-0">
          <Cover track={track} className="absolute inset-[4px] rounded-full" />
          <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="22" cy="22" r={r} fill="none" strokeWidth="2" className="stroke-ivory-dark dark:stroke-slate-700" />
            <circle
              cx="22"
              cy="22"
              r={r}
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - progress)}
              className="stroke-accent"
            />
          </svg>
        </span>
        <span className="hidden min-w-0 max-w-[9rem] text-left sm:block">
          <span className="block truncate text-sm leading-tight">{track.title}</span>
          <span className="block truncate text-[11px] text-cloud-dark dark:text-cloud-light">{track.subtitle}</span>
        </span>
      </button>
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent text-ivory-light shadow-md shadow-accent/30 outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 translate-x-px fill-current" />}
      </button>
    </div>
  );
}

// The full EQ desk, opened from the panel.
function DeskOverlay({ open, track, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="desk"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Mixing desk"
          className="fixed inset-0 z-[95] overflow-y-auto overscroll-contain sm:p-4 lg:p-6"
        >
          <div aria-hidden="true" className="fixed inset-0 -z-10 bg-slate-950/70 backdrop-blur-md" />
          <motion.div
            initial={{ y: 40, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="mx-auto min-h-[100dvh] max-w-6xl overflow-hidden bg-ivory-light shadow-2xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10 sm:min-h-0 sm:rounded-[1.75rem]"
          >
            <div className="flex items-center gap-3 border-b border-ivory-dark py-3 pl-5 pr-3 dark:border-slate-800">
              <p className="min-w-0 flex-1 truncate text-sm">
                <span className="font-medium text-slate-900 dark:text-ivory-light">Mixing desk</span>
                {track && <span className="text-cloud-dark dark:text-cloud-light"> · {track.title}</span>}
              </p>
              <button type="button" onClick={onClose} aria-label="Close the mixing desk" className={`${iconBtn} h-9 w-9`}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <Suspense fallback={<p className="py-24 text-center text-sm text-cloud-dark dark:text-cloud-light">Warming up the desk…</p>}>
              <MixerEq />
            </Suspense>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
