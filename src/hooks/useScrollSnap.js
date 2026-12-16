import { useEffect } from 'react';

// Gentle scroll snapping for the current page only: with `proximity` the page settles on a
// snap point (elements with a `snap-*` class) only when the scroll ends close to one.
export function useScrollSnap() {
  useEffect(() => {
    const root = document.documentElement;
    root.style.scrollSnapType = 'y proximity';
    return () => {
      root.style.scrollSnapType = '';
    };
  }, []);
}
