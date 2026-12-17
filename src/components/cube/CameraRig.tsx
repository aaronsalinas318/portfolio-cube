import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useRef, type ComponentRef } from 'react';
import { PerspectiveCamera, Spherical, TOUCH, Vector3 } from 'three';

export const DEFAULT_CAMERA_POSITION = new Vector3(4.6, 3.92, 6.22);
const DEFAULT_CAMERA_TARGET = new Vector3(0, 0, 0);
const RESET_DURATION_SECONDS = 0.5;
const INTRO_DURATION_SECONDS = 0.9;
const INTRO_AZIMUTH_OFFSET = 0.35;
const INTRO_START_DISTANCE = 9.3;
const PANEL_NUDGE_PX = 210;
const PANEL_NUDGE_DURATION_SECONDS = 0.2;

interface CameraAnimation {
  kind: 'intro' | 'reset';
  elapsed: number;
  duration: number;
  from: Vector3;
}

interface ViewOffsetState {
  factor: number;
  width: number;
  height: number;
}

function easeOutCubic(progress: number): number {
  const inverted = 1 - progress;
  return 1 - inverted * inverted * inverted;
}

function getIntroStartPosition(): Vector3 {
  const spherical = new Spherical().setFromVector3(DEFAULT_CAMERA_POSITION);
  spherical.radius = INTRO_START_DISTANCE;
  spherical.theta += INTRO_AZIMUTH_OFFSET;
  return new Vector3().setFromSpherical(spherical);
}

export interface CameraRigProps {
  reducedMotion: boolean;
  resetSignal: number;
  panelNudge: boolean;
  onOrbitStart: () => void;
  onOrbitEnd: () => void;
}

export default function CameraRig({
  reducedMotion,
  resetSignal,
  panelNudge,
  onOrbitStart,
  onOrbitEnd,
}: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const sceneCamera = useThree((state) => state.camera);
  const camera = sceneCamera instanceof PerspectiveCamera ? sceneCamera : null;
  const size = useThree((state) => state.size);
  const animationRef = useRef<CameraAnimation | null>(null);
  const hasStartedIntroRef = useRef(false);
  const previousResetSignalRef = useRef(resetSignal);
  const nudgeFactorRef = useRef(0);
  const lastViewOffsetRef = useRef<ViewOffsetState>({ factor: -1, width: -1, height: -1 });

  useLayoutEffect(() => {
    if (hasStartedIntroRef.current) {
      return;
    }
    hasStartedIntroRef.current = true;

    const controls = controlsRef.current;
    if (!controls || !camera) {
      return;
    }

    if (reducedMotion) {
      camera.position.copy(DEFAULT_CAMERA_POSITION);
      controls.target.copy(DEFAULT_CAMERA_TARGET);
      controls.update();
      return;
    }

    const from = getIntroStartPosition();
    camera.position.copy(from);
    controls.target.copy(DEFAULT_CAMERA_TARGET);
    controls.enableDamping = false;
    controls.update();
    animationRef.current = {
      kind: 'intro',
      elapsed: 0,
      duration: INTRO_DURATION_SECONDS,
      from,
    };
  }, [camera, reducedMotion]);

  useEffect(() => {
    if (!reducedMotion) {
      return;
    }

    const animation = animationRef.current;
    if (!animation) {
      return;
    }

    animationRef.current = null;
    const controls = controlsRef.current;
    if (!controls || !camera) {
      return;
    }

    camera.position.copy(DEFAULT_CAMERA_POSITION);
    controls.target.copy(DEFAULT_CAMERA_TARGET);
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
  }, [camera, reducedMotion]);

  useEffect(() => {
    if (resetSignal === previousResetSignalRef.current) {
      return;
    }
    previousResetSignalRef.current = resetSignal;

    const controls = controlsRef.current;
    if (!controls || !camera) {
      return;
    }

    if (reducedMotion) {
      animationRef.current = null;
      camera.position.copy(DEFAULT_CAMERA_POSITION);
      controls.target.copy(DEFAULT_CAMERA_TARGET);
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
      return;
    }

    controls.enableDamping = false;
    animationRef.current = {
      kind: 'reset',
      elapsed: 0,
      duration: RESET_DURATION_SECONDS,
      from: camera.position.clone(),
    };
  }, [camera, reducedMotion, resetSignal]);

  const handleStart = useCallback(() => {
    if (animationRef.current) {
      animationRef.current = null;
      const controls = controlsRef.current;
      if (controls) {
        controls.enableDamping = true;
      }
    }
    onOrbitStart();
  }, [onOrbitStart]);

  const handleEnd = useCallback(() => {
    onOrbitEnd();
  }, [onOrbitEnd]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const animation = animationRef.current;

    if (animation && controls && camera) {
      controls.enableDamping = false;
      animation.elapsed += delta;
      const progress = Math.min(1, animation.elapsed / animation.duration);
      const eased = easeOutCubic(progress);

      camera.position.lerpVectors(animation.from, DEFAULT_CAMERA_POSITION, eased);
      controls.target.copy(DEFAULT_CAMERA_TARGET);
      controls.update();

      if (progress >= 1) {
        camera.position.copy(DEFAULT_CAMERA_POSITION);
        controls.target.copy(DEFAULT_CAMERA_TARGET);
        controls.update();
        controls.enableDamping = true;
        animationRef.current = null;
      }
    }

    if (!camera) {
      return;
    }

    const nudgeTarget = panelNudge ? 1 : 0;
    let nextFactor = nudgeFactorRef.current;

    if (reducedMotion) {
      nextFactor = nudgeTarget;
    } else if (nextFactor < nudgeTarget) {
      nextFactor = Math.min(nudgeTarget, nextFactor + delta / PANEL_NUDGE_DURATION_SECONDS);
    } else if (nextFactor > nudgeTarget) {
      nextFactor = Math.max(nudgeTarget, nextFactor - delta / PANEL_NUDGE_DURATION_SECONDS);
    }

    nudgeFactorRef.current = nextFactor;

    const last = lastViewOffsetRef.current;
    if (nextFactor === last.factor && size.width === last.width && size.height === last.height) {
      return;
    }

    lastViewOffsetRef.current = { factor: nextFactor, width: size.width, height: size.height };

    const shift = PANEL_NUDGE_PX * nextFactor;
    if (shift < 0.05) {
      camera.setViewOffset(size.width, size.height, 0, 0, size.width, size.height);
      return;
    }

    camera.setViewOffset(size.width, size.height, shift, 0, size.width, size.height);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 0, 0]}
      enablePan={false}
      enableZoom
      minDistance={5.2}
      maxDistance={9.5}
      minPolarAngle={0.55}
      maxPolarAngle={2.25}
      rotateSpeed={0.55}
      enableDamping
      dampingFactor={0.07}
      touches={{ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE }}
      onStart={handleStart}
      onEnd={handleEnd}
    />
  );
}
