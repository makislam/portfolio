import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { fetchWall, mine } from './wall';

const SORTS = [
  { id: 'best', label: 'Top scores' },
  { id: 'new', label: 'Newest' },
];

// Everyone's saved lattes, under the simulator. `refresh` changes after a save;
// `highlight` is the id just saved, which gets a brief glow.
export default function LatteWall({ refresh, highlight }) {
  const [sort, setSort] = useState('best');
  const [state, setState] = useState({ status: 'loading', lattes: [] });

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, status: s.lattes.length ? 'refreshing' : 'loading' }));
    fetchWall(sort)
      .then((lattes) => alive && setState({ status: 'ready', lattes }))
      .catch((e) => alive && setState({ status: 'error', error: e.message, lattes: [] }));
    return () => {
      alive = false;
    };
  }, [sort, refresh]);

  const own = mine();

  return (
    <section className="border-t border-ivory-dark dark:border-slate-800 px-5 sm:px-8 py-8" aria-labelledby="latte-wall-title">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-accent">Latte wall</p>
          <h4 id="latte-wall-title" className="mt-1 text-2xl font-light tracking-tight text-slate-900 dark:text-ivory-light">
            Poured by visitors
          </h4>
        </div>
        <div role="tablist" aria-label="Sort lattes" className="inline-flex rounded-full border border-ivory-dark dark:border-slate-700 p-1">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={sort === s.id}
              onClick={() => setSort(s.id)}
              className={`px-3.5 py-1 rounded-full text-sm transition-colors ${
                sort === s.id
                  ? 'bg-slate-900 text-ivory-light dark:bg-ivory-light dark:text-slate-900'
                  : 'text-cloud-dark hover:text-slate-900 dark:text-cloud-light dark:hover:text-ivory-light'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {state.status === 'loading' && (
        <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-4" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex flex-col items-center gap-2">
              <span className="aspect-square w-full rounded-full bg-ivory-dark/60 dark:bg-slate-800 animate-pulse" />
              <span className="h-3 w-2/3 rounded bg-ivory-dark/60 dark:bg-slate-800 animate-pulse" />
            </li>
          ))}
        </ul>
      )}

      {state.status === 'error' && (
        <p className="py-6 text-center text-sm text-cloud-dark dark:text-cloud-light">{state.error}</p>
      )}

      {(state.status === 'ready' || state.status === 'refreshing') && state.lattes.length === 0 && (
        <p className="py-6 text-center text-sm text-cloud-dark dark:text-cloud-light">
          No lattes yet. Pour one and be the first on the wall.
        </p>
      )}

      {state.lattes.length > 0 && (
        <ul className={`grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6 transition-opacity ${state.status === 'refreshing' ? 'opacity-60' : ''}`}>
          <AnimatePresence initial={false}>
            {state.lattes.map((l, i) => {
              const isMine = own.has(l.id);
              const fresh = l.id === highlight;
              return (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center text-center min-w-0"
                >
                  <span className="relative w-full">
                    <img
                      src={l.image}
                      alt={`Latte by ${l.name}, ${l.score} out of 100`}
                      loading="lazy"
                      className={`w-full aspect-square rounded-full drop-shadow-md ${fresh ? 'ring-4 ring-accent/70 ring-offset-2 ring-offset-ivory-light dark:ring-offset-slate-900' : ''}`}
                    />
                    {sort === 'best' && i < 3 && (
                      <span className="absolute -top-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-ivory-light dark:bg-ivory-light dark:text-slate-900">
                        {i + 1}
                      </span>
                    )}
                  </span>
                  <span className="mt-2 w-full truncate text-sm font-medium text-slate-900 dark:text-ivory-light">
                    {l.name}
                    {isMine && <span className="ml-1 text-accent">· you</span>}
                  </span>
                  <span className="text-xs text-cloud-dark dark:text-cloud-light">{l.score} / 100</span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
