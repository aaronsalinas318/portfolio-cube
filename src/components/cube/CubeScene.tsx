import { ContactShadows } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';

import { getSlots } from '@/lib/projects';
import { useTheme } from '@/theme';

import CubieGrid from './CubieGrid';

export default function CubeScene() {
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

      <CubieGrid slots={slots} tokens={tokens} themeId={theme.id} />

      {/* OrbitControls stay disabled until the pointer pipeline step. */}
    </>
  );
}
