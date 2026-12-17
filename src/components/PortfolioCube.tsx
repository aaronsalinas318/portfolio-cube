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
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ACESFilmicToneMapping, getConsoleFunction, setConsoleFunction } from 'three';

import { createGestureTracker, type PointerSample } from '@/lib/cube/pointer';
import { prefersReducedMotion, REDUCED_MOTION_QUERY } from '@/lib/motion';
import { FINE_POINTER_QUERY, isFinePointer } from '@/lib/pointer';
import { getSlots } from '@/lib/projects';
import type { StickerId } from '@/lib/projects/types';
import { supportsWebGL } from '@/lib/webgl';
import { ThemeProvider } from '@/theme';

import CubeFallback from './CubeFallback';
import ProjectTooltip, { type TooltipAnchor } from './ProjectTooltip';
import CubeScene from './cube/CubeScene';
import type { StickerHoverStart, StickerPointerDown } from './cube/Sticker';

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

interface PointerEventLike {
  clientX: number;
  clientY: number;
  timeStamp: number;
  pointerId: number;
  button: number;
}

function toPointerSample(event: PointerEventLike): PointerSample {
  return {
    x: event.clientX,
    y: event.clientY,
    time: event.timeStamp,
    pointerId: event.pointerId,
    button: event.button,
  };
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
  const [selectedStickerId, setSelectedStickerId] = useState<StickerId | null>(null);
  const [orbiting, setOrbiting] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [tracker] = useState(() => createGestureTracker());
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hoveredIdRef = useRef<StickerId | null>(null);
  const activeHoverResetRef = useRef<(() => void) | null>(null);
  const tooltipAnchorRef = useRef<TooltipAnchor>({ x: 0, y: 0 });
  const pendingStickerRef = useRef<StickerId | null>(null);
  const gestureTargetRef = useRef<StickerId | null>(null);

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

  const selectSticker = useCallback((stickerId: StickerId) => {
    // Step 6 proves the click path locally; Step 7 derives selection from the URL.
    setSelectedStickerId(stickerId);
  }, []);

  const handleStickerPointerDown = useCallback<StickerPointerDown>(
    (stickerId, sample) => {
      tracker.down(sample);
      if (tracker.isTracking()) {
        pendingStickerRef.current = stickerId;
      }
    },
    [tracker],
  );

  const handleSurfacePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      clearHover();
      stageRef.current?.focus({ preventScroll: true });

      const sample = toPointerSample(event);
      const target = pendingStickerRef.current;
      pendingStickerRef.current = null;
      tracker.down(sample);

      if (!tracker.isTracking()) {
        gestureTargetRef.current = null;
        return;
      }

      if (sample.button === 0) {
        gestureTargetRef.current = target;
      }
    },
    [clearHover, tracker],
  );

  const handleOrbitStart = useCallback(() => {
    setOrbiting(true);
  }, []);

  const handleOrbitEnd = useCallback(() => {
    setOrbiting(false);
  }, []);

  const handleResetView = useCallback(() => {
    setResetSignal((count) => count + 1);
  }, []);

  const handleStageKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'r' && event.key !== 'R') {
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      handleResetView();
    },
    [handleResetView],
  );

  useEffect(() => {
    const canvas = canvasWrapperRef.current?.querySelector('canvas');
    if (canvas) {
      const cursor = orbiting ? 'grabbing' : hoveredStickerId ? 'pointer' : 'default';
      canvas.style.cursor = cursor;
    }
  }, [hoveredStickerId, orbiting]);

  useEffect(() => {
    if (!showCanvas) {
      return;
    }

    const handlePointerMove = (event: PointerEvent): void => {
      tracker.move(toPointerSample(event));
    };

    const handlePointerUp = (event: PointerEvent): void => {
      const result = tracker.up(toPointerSample(event));
      const target = gestureTargetRef.current;
      if (!tracker.isTracking()) {
        gestureTargetRef.current = null;
      }
      if (result === 'tap' && target !== null) {
        selectSticker(target);
      }
    };

    const handlePointerCancel = (event: PointerEvent): void => {
      tracker.cancel(event.pointerId);
      gestureTargetRef.current = null;
    };

    const handleWindowBlur = (): void => {
      tracker.cancel();
      gestureTargetRef.current = null;
      pendingStickerRef.current = null;
      clearHover();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('blur', handleWindowBlur);
      tracker.cancel();
      gestureTargetRef.current = null;
      pendingStickerRef.current = null;
      clearHover();
    };
  }, [clearHover, selectSticker, showCanvas, tracker]);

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
                className="cube-stage"
                ref={stageRef}
                tabIndex={-1}
                onKeyDown={handleStageKeyDown}
              >
                <div
                  className="cube-canvas"
                  aria-hidden="true"
                  ref={canvasWrapperRef}
                  data-selected-sticker={selectedStickerId ?? undefined}
                  onPointerDown={handleSurfacePointerDown}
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
                      resetSignal={resetSignal}
                      onHoverStart={handleHoverStart}
                      onHoverEnd={handleHoverEnd}
                      onStickerPointerDown={handleStickerPointerDown}
                      onOrbitStart={handleOrbitStart}
                      onOrbitEnd={handleOrbitEnd}
                    />
                  </Canvas>
                </div>
                <button type="button" className="cube-reset" onClick={handleResetView}>
                  Reset view
                </button>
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
