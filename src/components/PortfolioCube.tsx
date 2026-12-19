import { Canvas } from '@react-three/fiber';
import { RefreshCw, RotateCcw } from 'lucide-react';
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ACESFilmicToneMapping, getConsoleFunction, setConsoleFunction } from 'three';

import { createGestureTracker, type PointerSample } from '@/lib/cube/pointer';
import { getCenterLogoDefinition } from '@/lib/cube/logos';
import { FINE_POINTER_QUERY, isFinePointer } from '@/lib/pointer';
import { getProjectBySlug, getSlots } from '@/lib/projects';
import { useReducedMotion } from '@/lib/useReducedMotion';
import type { StickerId } from '@/lib/projects/types';
import {
  onUrlChange,
  readPortfolioUrlState,
  readProjectSlug,
  writeProjectSlug,
} from '@/lib/url-state';
import { supportsWebGL } from '@/lib/webgl';
import { ThemeProvider } from '@/theme';

import CubeFallback from './CubeFallback';
import CubeSkeleton from './CubeSkeleton';
import ProjectDetailPanel from './ProjectDetailPanel';
import ProjectTooltip, { type TooltipAnchor } from './ProjectTooltip';
import CubeScene from './cube/CubeScene';
import type { StickerHoverStart, StickerPointerDown } from './cube/Sticker';

const DOCKED_PANEL_QUERY = '(min-width: 1024px)';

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

function subscribeToDockedPanelChange(onStoreChange: () => void): () => void {
  return subscribeToMediaQuery(DOCKED_PANEL_QUERY, onStoreChange);
}

function subscribeToFinePointerChange(onStoreChange: () => void): () => void {
  return subscribeToMediaQuery(FINE_POINTER_QUERY, onStoreChange);
}

function getIsDockedPanel(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DOCKED_PANEL_QUERY).matches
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

function useIsDockedPanel(): boolean {
  return useSyncExternalStore(subscribeToDockedPanelChange, getIsDockedPanel, getFalseOnServer);
}

function useFinePointer(): boolean {
  return useSyncExternalStore(subscribeToFinePointerChange, isFinePointer, getFalseOnServer);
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
      return <CubeFallback message="The 3D view could not be started." />;
    }

    return this.props.children;
  }
}

export default function PortfolioCube() {
  installThreeClockWarningFilter();
  const isDockedPanel = useIsDockedPanel();
  const finePointer = useFinePointer();
  const reducedMotion = useReducedMotion();
  const webglAvailable = supportsWebGL();
  const showCanvas = webglAvailable;

  const slots = getSlots();
  const [hoveredStickerId, setHoveredStickerId] = useState<StickerId | null>(null);
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const autoRestoreAttemptedRef = useRef(false);
  const autoRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => readProjectSlug());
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
  const selectedSlugRef = useRef<string | null>(selectedSlug);
  const previousSelectedSlugRef = useRef<string | null>(selectedSlug);
  const triggerRef = useRef<HTMLElement | null>(null);
  const pointerDownTriggerRef = useRef<HTMLElement | null>(null);

  const selectedProject = selectedSlug === null ? null : getProjectBySlug(selectedSlug);
  const selectedStickerId = selectedProject?.slot ?? null;
  const panelNudge = selectedProject !== null && isDockedPanel;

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

  const applyUrlState = useCallback(() => {
    const state = readPortfolioUrlState();
    if (state.invalidProject) {
      writeProjectSlug(null);
    }

    const nextSlug = state.invalidProject ? null : state.slug;

    clearHover();
    pendingStickerRef.current = null;
    gestureTargetRef.current = null;
    tracker.cancel();

    if (selectedSlugRef.current !== nextSlug) {
      selectedSlugRef.current = nextSlug;
      setSelectedSlug(nextSlug);
    }
  }, [clearHover, tracker]);

  const selectProject = useCallback((slug: string | null, trigger?: HTMLElement | null) => {
    const wasOpen = selectedSlugRef.current !== null;
    if (slug !== null && !wasOpen) {
      triggerRef.current = trigger ?? null;
    }
    selectedSlugRef.current = slug;
    writeProjectSlug(slug);
    setSelectedSlug(slug);
  }, []);

  const handleClosePanel = useCallback(() => {
    selectProject(null);
  }, [selectProject]);

  const handlePanelNavigate = useCallback(
    (slug: string) => {
      selectProject(slug);
    },
    [selectProject],
  );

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
      const sample = toPointerSample(event);
      const target = pendingStickerRef.current;
      pendingStickerRef.current = null;
      pointerDownTriggerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      clearHover();
      stageRef.current?.focus({ preventScroll: true });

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

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const remountScene = useCallback(() => {
    setContextLost(false);
    setCanvasElement(null);
    setSceneReady(false);
    setSceneKey((key) => key + 1);
  }, []);

  const handleStageKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
    const initialState = readPortfolioUrlState();
    if (initialState.invalidProject) {
      writeProjectSlug(null);
    }
    return onUrlChange(applyUrlState);
  }, [applyUrlState]);

  useEffect(() => {
    if (selectedSlug === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return;
      }
      event.preventDefault();
      selectProject(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectProject, selectedSlug]);

  useEffect(() => {
    if (selectedProject === null || isDockedPanel) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isDockedPanel, selectedProject]);

  useEffect(() => {
    const hadSelection = previousSelectedSlugRef.current !== null;
    previousSelectedSlugRef.current = selectedSlug;

    if (!hadSelection || selectedSlug !== null) {
      return;
    }

    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (trigger?.isConnected && !trigger.closest('[hidden]')) {
      trigger.focus({ preventScroll: true });
      return;
    }

    stageRef.current?.focus({ preventScroll: true });
  }, [selectedSlug]);

  useEffect(() => {
    const canvas = canvasWrapperRef.current?.querySelector('canvas');
    if (canvas) {
      const cursor = orbiting ? 'grabbing' : hoveredStickerId ? 'pointer' : 'default';
      canvas.style.cursor = cursor;
    }
  }, [hoveredStickerId, orbiting]);

  useEffect(() => {
    if (!canvasElement) {
      return;
    }

    const handleContextLost = (event: Event): void => {
      event.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = (): void => {
      if (autoRestoreTimerRef.current !== null) {
        clearTimeout(autoRestoreTimerRef.current);
        autoRestoreTimerRef.current = null;
      }
      setContextLost(false);
    };

    canvasElement.addEventListener('webglcontextlost', handleContextLost);
    canvasElement.addEventListener('webglcontextrestored', handleContextRestored);
    return () => {
      canvasElement.removeEventListener('webglcontextlost', handleContextLost);
      canvasElement.removeEventListener('webglcontextrestored', handleContextRestored);
    };
  }, [canvasElement]);

  useEffect(() => {
    if (!contextLost || autoRestoreAttemptedRef.current) {
      return;
    }

    autoRestoreAttemptedRef.current = true;
    const canvas = canvasElement;
    autoRestoreTimerRef.current = setTimeout(() => {
      autoRestoreTimerRef.current = null;
      if (!canvas) {
        remountScene();
        return;
      }

      const context = (canvas.getContext('webgl2') ??
        canvas.getContext('webgl') ??
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
      const loseContext = context?.getExtension('WEBGL_lose_context');
      if (loseContext && typeof loseContext.restoreContext === 'function') {
        try {
          loseContext.restoreContext();
          return;
        } catch {
          // Fall through to a single canvas remount.
        }
      }
      remountScene();
    }, 1000);

    return () => {
      if (autoRestoreTimerRef.current !== null) {
        clearTimeout(autoRestoreTimerRef.current);
        autoRestoreTimerRef.current = null;
      }
    };
  }, [canvasElement, contextLost, remountScene]);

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
      const trigger = pointerDownTriggerRef.current;
      gestureTargetRef.current = null;
      pointerDownTriggerRef.current = null;

      if (result !== 'tap') {
        return;
      }

      if (target !== null) {
        const slot = slots.find((candidate) => candidate.id === target);
        if (slot?.project) {
          selectProject(slot.project.slug, trigger);
        }
        return;
      }

      if (selectedSlugRef.current !== null) {
        selectProject(null);
      }
    };

    const handlePointerCancel = (event: PointerEvent): void => {
      tracker.cancel(event.pointerId);
      gestureTargetRef.current = null;
      pointerDownTriggerRef.current = null;
    };

    const handleWindowBlur = (): void => {
      tracker.cancel();
      gestureTargetRef.current = null;
      pendingStickerRef.current = null;
      pointerDownTriggerRef.current = null;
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
      pointerDownTriggerRef.current = null;
      clearHover();
    };
  }, [clearHover, selectProject, showCanvas, slots, tracker]);

  const hoveredSlot =
    hoveredStickerId === null ? null : (slots.find((slot) => slot.id === hoveredStickerId) ?? null);
  const hoveredLogo =
    hoveredSlot && !hoveredSlot.project ? getCenterLogoDefinition(hoveredSlot) : null;

  return (
    <ThemeProvider>
      <div className="portfolio-cube">
        {!webglAvailable ? (
          <CubeFallback />
        ) : (
          <CubeErrorBoundary>
            <Suspense fallback={<CubeSkeleton />}>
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
                    key={sceneKey}
                    frameloop={contextLost ? 'never' : 'always'}
                    dpr={[1, 2]}
                    camera={{ fov: 38, position: [4.6, 3.92, 6.22] }}
                    gl={{ alpha: true }}
                    onCreated={({ gl }) => {
                      gl.toneMapping = ACESFilmicToneMapping;
                      gl.toneMappingExposure = 1.05;
                      setCanvasElement(gl.domElement);
                      setContextLost(false);
                    }}
                  >
                    <CubeScene
                      finePointer={finePointer}
                      reducedMotion={reducedMotion}
                      resetSignal={resetSignal}
                      panelNudge={panelNudge}
                      selectedStickerId={selectedStickerId}
                      onHoverStart={handleHoverStart}
                      onHoverEnd={handleHoverEnd}
                      onStickerPointerDown={handleStickerPointerDown}
                      onOrbitStart={handleOrbitStart}
                      onOrbitEnd={handleOrbitEnd}
                      onSceneReady={handleSceneReady}
                    />
                  </Canvas>
                </div>
                {!sceneReady ? null : contextLost ? (
                  <div className="cube-notice" role="status">
                    <p className="cube-notice__title">3D view paused</p>
                    <p className="cube-notice__message">
                      The browser released the WebGL context. Reload the cube to keep exploring.
                    </p>
                    <button type="button" className="cube-notice__retry" onClick={remountScene}>
                      <RefreshCw aria-hidden="true" size={16} />
                      Reload 3D view
                    </button>
                  </div>
                ) : (
                  <button type="button" className="cube-reset" onClick={handleResetView}>
                    <RotateCcw aria-hidden="true" size={16} />
                    Reset view
                  </button>
                )}
              </div>
              {hoveredSlot?.project ? (
                <ProjectTooltip
                  slot={hoveredSlot}
                  anchorRef={tooltipAnchorRef}
                  logo={hoveredLogo}
                />
              ) : null}
              {!sceneReady ? <CubeSkeleton overlay /> : null}
            </Suspense>
          </CubeErrorBoundary>
        )}
        {selectedProject ? (
          <ProjectDetailPanel
            project={selectedProject}
            onClose={handleClosePanel}
            onNavigate={handlePanelNavigate}
          />
        ) : null}
      </div>
    </ThemeProvider>
  );
}
