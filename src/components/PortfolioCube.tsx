import { Canvas } from '@react-three/fiber';
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { ACESFilmicToneMapping, getConsoleFunction, setConsoleFunction } from 'three';

import { prefersReducedMotion, REDUCED_MOTION_QUERY } from '@/lib/motion';
import { FINE_POINTER_QUERY, isFinePointer } from '@/lib/pointer';
import { getSlots } from '@/lib/projects';
import type { StickerId } from '@/lib/projects/types';
import { supportsWebGL } from '@/lib/webgl';
import { ThemeProvider } from '@/theme';

import CubeFallback from './CubeFallback';
import ProjectTooltip, { type TooltipAnchor } from './ProjectTooltip';
import CubeScene from './cube/CubeScene';
import type { StickerHoverStart } from './cube/Sticker';

const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Pinned @react-three/fiber 9.8.2 still instantiates THREE.Clock, which three
 * r183+ marks as deprecated. Forward every other three.js message untouched.
 */
function installThreeClockWarningFilter(): void {
  if (getConsoleFunction() !== null) {
    return;
  }

  setConsoleFunction((type, message, ...params) => {
    if (type === 'warn' && message.startsWith('THREE.Clock: This module has been deprecated')) {
      return;
    }

    const output = type === 'error' ? console.error : type === 'warn' ? console.warn : console.log;
    output(message, ...params);
  });
}

function subscribeToMediaQuery(query: string, onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const mediaQuery = window.matchMedia(query);
  mediaQuery.addEventListener('change', onStoreChange);
  return () => mediaQuery.removeEventListener('change', onStoreChange);
}

function subscribeToDesktopChange(onStoreChange: () => void): () => void {
  return subscribeToMediaQuery(DESKTOP_QUERY, onStoreChange);
}

function subscribeToFinePointerChange(onStoreChange: () => void): () => void {
  return subscribeToMediaQuery(FINE_POINTER_QUERY, onStoreChange);
}

function subscribeToReducedMotionChange(onStoreChange: () => void): () => void {
  return subscribeToMediaQuery(REDUCED_MOTION_QUERY, onStoreChange);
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

function useFinePointer(): boolean {
  return useSyncExternalStore(subscribeToFinePointerChange, isFinePointer, getFalseOnServer);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotionChange,
    prefersReducedMotion,
    getFalseOnServer,
  );
}

interface CubeErrorBoundaryProps {
  children: ReactNode;
}

interface CubeErrorBoundaryState {
  hasError: boolean;
}

class CubeErrorBoundary extends Component<CubeErrorBoundaryProps, CubeErrorBoundaryState> {
  state: CubeErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CubeErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('3D cube failed to render', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <CubeFallback message="The 3D view could not be started. The project list below has every project, and all links still work." />
      );
    }

    return this.props.children;
  }
}

export default function PortfolioCube() {
  installThreeClockWarningFilter();
  const isDesktop = useIsDesktop();
  const finePointer = useFinePointer();
  const reducedMotion = useReducedMotion();
  const webglAvailable = isDesktop && supportsWebGL();
  const showCanvas = isDesktop && webglAvailable;

  const slots = getSlots();
  const [hoveredStickerId, setHoveredStickerId] = useState<StickerId | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const hoveredIdRef = useRef<StickerId | null>(null);
  const activeHoverResetRef = useRef<(() => void) | null>(null);
  const tooltipAnchorRef = useRef<TooltipAnchor>({ x: 0, y: 0 });

  const handleHoverStart = useCallback<StickerHoverStart>((slot, clientX, clientY, resetHover) => {
    activeHoverResetRef.current = resetHover;
    hoveredIdRef.current = slot.id;
    tooltipAnchorRef.current = { x: clientX, y: clientY };
    setHoveredStickerId(slot.id);
  }, []);

  const handleHoverEnd = useCallback((stickerId: StickerId) => {
    if (hoveredIdRef.current !== stickerId) {
      return;
    }
    hoveredIdRef.current = null;
    activeHoverResetRef.current = null;
    setHoveredStickerId(null);
  }, []);

  const clearHover = useCallback(() => {
    activeHoverResetRef.current?.();
    activeHoverResetRef.current = null;
    hoveredIdRef.current = null;
    setHoveredStickerId(null);
  }, []);

  useEffect(() => {
    const canvas = canvasWrapperRef.current?.querySelector('canvas');
    if (canvas) {
      canvas.style.cursor = hoveredStickerId ? 'pointer' : '';
    }
  }, [hoveredStickerId]);

  useEffect(() => {
    if (!showCanvas) {
      return;
    }

    const handleWindowBlur = (): void => clearHover();
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      clearHover();
    };
  }, [clearHover, showCanvas]);

  const hoveredSlot =
    hoveredStickerId === null ? null : (slots.find((slot) => slot.id === hoveredStickerId) ?? null);

  return (
    <ThemeProvider>
      <div className="portfolio-cube">
        {!isDesktop ? (
          <CubeFallback
            title="3D view available on larger screens"
            message="Open this page on a wider screen with WebGL to explore the cube. The project list below has every project."
          />
        ) : !webglAvailable ? (
          <CubeFallback />
        ) : (
          <CubeErrorBoundary>
            <Suspense
              fallback={
                <CubeFallback title="Loading 3D view" message="Preparing the interactive cube." />
              }
            >
              <div
                className="cube-canvas"
                aria-hidden="true"
                ref={canvasWrapperRef}
                onPointerDown={clearHover}
                onPointerLeave={clearHover}
              >
                <Canvas
                  dpr={[1, 2]}
                  camera={{ fov: 38, position: [4.6, 3.92, 6.22] }}
                  gl={{ alpha: true }}
                  onCreated={({ gl }) => {
                    gl.toneMapping = ACESFilmicToneMapping;
                    gl.toneMappingExposure = 1.05;
                  }}
                >
                  <CubeScene
                    finePointer={finePointer}
                    reducedMotion={reducedMotion}
                    onHoverStart={handleHoverStart}
                    onHoverEnd={handleHoverEnd}
                  />
                </Canvas>
              </div>
              {hoveredSlot?.project ? (
                <ProjectTooltip slot={hoveredSlot} anchorRef={tooltipAnchorRef} />
              ) : null}
            </Suspense>
          </CubeErrorBoundary>
        )}
      </div>
    </ThemeProvider>
  );
}
