import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useSyncExternalStore, type ErrorInfo, type ReactNode } from 'react';
import { ACESFilmicToneMapping, getConsoleFunction, setConsoleFunction } from 'three';

import { supportsWebGL } from '@/lib/webgl';
import { ThemeProvider } from '@/theme';

import CubeFallback from './CubeFallback';
import CubeScene from './cube/CubeScene';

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

function subscribeToDesktopChange(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener('change', onStoreChange);
  return () => query.removeEventListener('change', onStoreChange);
}

function getIsDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(DESKTOP_QUERY).matches
  );
}

function getIsDesktopOnServer(): boolean {
  return false;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeToDesktopChange, getIsDesktop, getIsDesktopOnServer);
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
  const webglAvailable = isDesktop && supportsWebGL();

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
              <div className="cube-canvas" aria-hidden="true">
                <Canvas
                  dpr={[1, 2]}
                  camera={{ fov: 38, position: [4.6, 3.92, 6.22] }}
                  gl={{ alpha: true }}
                  onCreated={({ gl }) => {
                    gl.toneMapping = ACESFilmicToneMapping;
                    gl.toneMappingExposure = 1.05;
                  }}
                >
                  <CubeScene />
                </Canvas>
              </div>
            </Suspense>
          </CubeErrorBoundary>
        )}
      </div>
    </ThemeProvider>
  );
}
