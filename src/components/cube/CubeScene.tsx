import { ContactShadows } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { memo, useEffect } from 'react';

import type { ProjectFilter } from '@/lib/filters';
import { getSlots } from '@/lib/projects';
import type { StickerId } from '@/lib/projects/types';
import { useTheme } from '@/theme';

import CameraRig from './CameraRig';
import CubieGrid from './CubieGrid';
import type { StickerHoverStart, StickerPointerDown } from './Sticker';

export interface CubeSceneProps {
  finePointer: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  panelNudge: boolean;
  filter: ProjectFilter | null;
  selectedStickerId: StickerId | null;
  onHoverStart: StickerHoverStart;
  onHoverEnd: (stickerId: StickerId) => void;
  onStickerPointerDown: StickerPointerDown;
  onOrbitStart: () => void;
  onOrbitEnd: () => void;
}

function CubeScene({
  finePointer,
  reducedMotion,
  resetSignal,
  panelNudge,
  filter,
  selectedStickerId,
  onHoverStart,
  onHoverEnd,
  onStickerPointerDown,
  onOrbitStart,
  onOrbitEnd,
}: CubeSceneProps) {
  const { theme } = useTheme();
  const { tokens } = theme;
  const gl = useThree((state) => state.gl);
  const { lighting } = tokens;
  const slots = getSlots();

  useEffect(() => {
    // Keep the canvas transparent so the CSS vignette behind it stays visible.
    gl.setClearColor(tokens.canvasClearColor, 0);
  }, [gl, tokens.canvasClearColor]);

  return (
    <>
      <hemisphereLight
        args={[lighting.ambientSky, lighting.ambientGround, lighting.ambientIntensity]}
      />

      {/* Key, fill and rim follow the lighting tokens from the active theme. */}
      <directionalLight
        position={[5, 7, 6]}
        color={lighting.keyColor}
        intensity={lighting.keyIntensity}
      />
      <directionalLight
        position={[-5, 2, 3]}
        color={lighting.fillColor}
        intensity={lighting.fillIntensity}
      />
      <directionalLight
        position={[-2, 3, -6]}
        color={lighting.rimColor}
        intensity={lighting.rimIntensity}
      />

      <ContactShadows
        key={lighting.ambientGround}
        position={[0, -1.75, 0]}
        opacity={0.35}
        scale={7}
        blur={2.4}
        far={4}
        resolution={256}
        frames={1}
        color={lighting.ambientGround}
      />

      <CameraRig
        reducedMotion={reducedMotion}
        resetSignal={resetSignal}
        panelNudge={panelNudge}
        onOrbitStart={onOrbitStart}
        onOrbitEnd={onOrbitEnd}
      />

      <CubieGrid
        slots={slots}
        tokens={tokens}
        themeId={theme.id}
        finePointer={finePointer}
        reducedMotion={reducedMotion}
        filter={filter}
        selectedStickerId={selectedStickerId}
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
        onPointerDown={onStickerPointerDown}
      />
    </>
  );
}

export default memo(CubeScene);
