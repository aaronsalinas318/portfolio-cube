import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import PortfolioCube from './PortfolioCube';

const DESKTOP_QUERY = '(min-width: 768px)';

function subscribeToDesktopChange(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const mediaQuery = window.matchMedia(DESKTOP_QUERY);
  mediaQuery.addEventListener('change', onStoreChange);
  return () => mediaQuery.removeEventListener('change', onStoreChange);
}

function getIsDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DESKTOP_QUERY).matches
  );
}

function getFalseOnServer(): boolean {
  return false;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeToDesktopChange, getIsDesktop, getFalseOnServer);
}

/**
 * Keeps the experience list-first below 768 px. The 3D island only mounts on
 * desktop or after the visitor explicitly opts in on a small screen.
 */
export default function CubeSection() {
  const isDesktop = useIsDesktop();
  const [mobileOptIn, setMobileOptIn] = useState(false);
  const optInButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);
  const showCube = isDesktop || mobileOptIn;

  useEffect(() => {
    if (!returnFocusRef.current || showCube) {
      return;
    }

    returnFocusRef.current = false;
    const heading = document.getElementById('projects-heading');
    if (heading) {
      heading.focus({ preventScroll: false });
      return;
    }
    optInButtonRef.current?.focus({ preventScroll: false });
  }, [showCube]);

  const handleOptIn = useCallback(() => {
    setMobileOptIn(true);
  }, []);

  const handleBackToList = useCallback(() => {
    returnFocusRef.current = true;
    setMobileOptIn(false);
  }, []);

  if (!showCube) {
    return (
      <div className="cube-opt-in">
        <p className="cube-opt-in__message">
          The 3D cube is off on small screens to keep the page light and the project list first. Load
          it when you want to explore the cube.
        </p>
        <button
          ref={optInButtonRef}
          type="button"
          className="cube-opt-in__button"
          onClick={handleOptIn}
        >
          View as 3D cube
        </button>
      </div>
    );
  }

  return (
    <div className="cube-section">
      {!isDesktop ? (
        <div className="cube-mobile-bar">
          <button type="button" className="cube-back-to-list" onClick={handleBackToList}>
            Back to list
          </button>
        </div>
      ) : null}
      <PortfolioCube force3D={!isDesktop} />
    </div>
  );
}
