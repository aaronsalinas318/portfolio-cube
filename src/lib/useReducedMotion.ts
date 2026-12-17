import { useEffect, useState } from 'react';

import { prefersReducedMotion, REDUCED_MOTION_QUERY } from './motion';

/**
 * Tracks the visitor's reduced-motion preference. Starts as false during SSR
 * and hydration, then reads the media query after mount and follows changes.
 */
export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = (): void => {
      setReducedMotion(prefersReducedMotion());
    };

    update();
    mediaQuery.addEventListener('change', update);
    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  return reducedMotion;
}
