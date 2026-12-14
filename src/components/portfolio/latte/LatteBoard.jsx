import React, { useEffect, useState } from 'react';
import { fetchLattes, saveLatte, shrinkImage } from '@/api/latteBoard';

// The shared board under the latte game: other people's lattes, best first or newest first,
// and the form that saves yours. Hidden when the board isn't set up (no Redis on the server).

const NAME_KEY = 'latte-board-name';
const PREVIEW = 12;

const field =
  'min-w-0 flex-1 rounded-full border border-ivory-dark dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2 text-sm text-slate-900 dark:text-ivory-light placeholder:text-cloud-dark focus:outline-none focus:ring-2 focus:ring-accent/40';

export function SaveLatte({ res, total, btn, onSaved }) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [state, setState] = useState({ kind: 'idle' });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || state.kind === 'saving') return;
    setState({ kind: 'saving' });
    try {
      localStorage.setItem(NAME_KEY, name.trim());
    } catch {
      // Private mode: the name just isn't remembered.
    }
    try {
      const pct = (v) => Math.round((v || 0) * 100);
      const out = await saveLatte({
        name,
        score: total,
        parts: { grind: pct(res.grind), tamp: pct(res.tamp), pull: pct(res.pull), steam: pct(res.steam), art: pct(res.art) },
        image: await shrinkImage(res.image),
      });
      setState({ kind: 'saved', rank: out.rank });
      onSaved?.(out.entry);
    } catch (err) {
      setState({ kind: 'error', message: err.message });
    }
  };

  if (state.kind === 'saved') {
    return (
      <p className="mt-4 text-sm text-slate-900 dark:text-ivory-light">
        Saved to the board{state.rank ? `. You're #${state.rank}.` : '.'}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4">
      <div className="flex gap-2">
        <input
          className={field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="Your name"
          aria-label="Your name for the board"
          autoComplete="nickname"
        />
        <button type="submit" className={btn} disabled={!name.trim() || state.kind === 'saving'}>
          {state.kind === 'saving' ? 'Saving…' : 'Save to board'}
        </button>
      </div>
      {state.kind === 'error' && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{state.message}</p>}
    </form>
  );
}

function Entry({ e, rank, mine }) {
  return (
    <li className="flex flex-col items-center text-center">
      <div className={`relative rounded-full ${mine ? 'ring-2 ring-accent ring-offset-2 ring-offset-ivory-light dark:ring-offset-slate-900' : ''}`}>
        <img src={e.image} alt={`${e.name}'s latte`} loading="lazy" className="w-16 h-16 sm:w-20 sm:h-20" />
        {rank != null && (
          <span className="absolute -top-1 -left-1 grid h-5 min-w-5 place-items-center rounded-full bg-slate-900 dark:bg-ivory-light px-1 text-[10px] font-medium text-ivory-light dark:text-slate-900">
            {rank}
          </span>
        )}
      </div>
      <span className="mt-1.5 w-full truncate text-xs text-slate-900 dark:text-ivory-light" title={e.name}>
        {e.name}
      </span>
      <span className="text-xs text-cloud-dark dark:text-cloud-light">{e.score}</span>
    </li>
  );
}

export default function LatteBoard({ refreshKey, mineId, onAvailability }) {
  const [view, setView] = useState('top');
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let live = true;
    setError(null);
    fetchLattes(view)
      .then((list) => {
        if (!live) return;
        setEntries(list);
        onAvailability?.(true);
      })
      .catch((err) => {
        if (!live) return;
        if (err.unavailable) onAvailability?.(false);
        setError(err);
      });
    return () => {
      live = false;
    };
  }, [view, refreshKey]);

  if (error?.unavailable) return null;

  const shown = entries ? (all ? entries : entries.slice(0, PREVIEW)) : [];
  const tab = (v, label) => (
    <button
      type="button"
      onClick={() => {
        setView(v);
        setAll(false);
      }}
      className={`rounded-full px-3 py-1 text-xs transition-colors ${
        view === v ? 'bg-slate-900 text-ivory-light dark:bg-ivory-light dark:text-slate-900' : 'text-cloud-dark dark:text-cloud-light hover:text-slate-900 dark:hover:text-ivory-light'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="border-t border-ivory-dark dark:border-slate-700 p-4 md:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.2em] text-cloud-dark dark:text-cloud-light">Other people's lattes</p>
        <div className="flex gap-1">
          {tab('top', 'Best')}
          {tab('recent', 'Latest')}
        </div>
      </div>
      {error && <p className="text-sm text-cloud-dark dark:text-cloud-light">{error.message}</p>}
      {!error && entries === null && <p className="text-sm text-cloud-dark dark:text-cloud-light">Loading the board…</p>}
      {!error && entries?.length === 0 && (
        <p className="text-sm text-cloud-dark dark:text-cloud-light">No lattes yet. Make one and be the first on the board.</p>
      )}
      {shown.length > 0 && (
        <ul className="grid grid-cols-4 sm:grid-cols-6 gap-x-3 gap-y-4">
          {shown.map((e, i) => (
            <Entry key={e.id} e={e} rank={view === 'top' ? i + 1 : null} mine={e.id === mineId} />
          ))}
        </ul>
      )}
      {entries && entries.length > PREVIEW && (
        <button
          type="button"
          onClick={() => setAll((a) => !a)}
          className="mt-4 text-sm text-cloud-dark dark:text-cloud-light hover:text-slate-900 dark:hover:text-ivory-light"
        >
          {all ? 'Show fewer' : `Show all ${entries.length}`}
        </button>
      )}
    </div>
  );
}
