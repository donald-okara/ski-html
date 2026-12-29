import { useEffect, useReducer } from 'react';
import { isLoaded, loadLanguages } from '../format/code/colours';

/** Gets the colours of these languages, by name or in one string with spaces. Until they are here, code is plain and has the same size. */
export const useLanguages = (names: string): boolean => {
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const ready = isLoaded(...names.split(' '));
  useEffect(() => {
    if (ready) return;
    let here = true;
    const all = names.split(' ');
    // Another block may have got them since this one was drawn.
    void loadLanguages(...all).then(() => { if (here && isLoaded(...all)) draw(); });
    return () => { here = false; };
  }, [names, ready]);
  return ready;
};
