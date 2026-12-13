import { useEffect, useState } from 'react';

// The layouts for the experience and projects sections.
export const DESIGNS = [
  { value: 'blueprint', label: 'Blueprint' },
  { value: 'bento', label: 'Bento' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'classic', label: 'Classic' },
];

export const DEFAULT_DESIGN = 'blueprint';

const isDesign = (v) => DESIGNS.some((d) => d.value === v);

// Reads ?design=<name> from the URL. The switcher only shows when that
// parameter is present, so visitors see the default layout only.
export function useDesign() {
  const read = () => {
    if (typeof window === 'undefined') return { design: DEFAULT_DESIGN, preview: false };
    const param = new URLSearchParams(window.location.search).get('design');
    return { design: isDesign(param) ? param : DEFAULT_DESIGN, preview: param !== null };
  };
  const [state, setState] = useState(read);

  useEffect(() => {
    const onPop = () => setState(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setDesign = (value) => {
    const url = new URL(window.location.href);
    url.searchParams.set('design', value);
    window.history.replaceState(null, '', url);
    setState({ design: value, preview: true });
  };

  return { ...state, setDesign };
}
