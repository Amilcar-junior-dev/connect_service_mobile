import { useCallback, useEffect, useRef } from 'react';

/** Diz se o componente ainda está na tela. Use depois de um await. */
export function useIsMounted(): () => boolean {
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  return useCallback(() => mounted.current, []);
}
