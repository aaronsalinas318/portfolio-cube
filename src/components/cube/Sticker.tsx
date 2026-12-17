import { memo, useEffect, useMemo } from 'react';
import { MeshStandardMaterial, PlaneGeometry, Vector4 } from 'three';

import { STICKER_SIZE, type QuaternionTuple, type Vec3 } from '@/lib/cube/geometry';
import type { StickerAtlas } from '@/lib/cube/textures';
import type { StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

const MAX_EMISSIVE_INTENSITY = 0.3;

const stickerGeometry = new PlaneGeometry(STICKER_SIZE, STICKER_SIZE);

interface StickerProps {
  slot: StickerSlot;
  stickerIndex: number;
  position: Vec3;
  quaternion: QuaternionTuple;
  atlas: StickerAtlas;
  tokens: ThemeTokens;
}

function StickerMesh({ slot, stickerIndex, position, quaternion, atlas, tokens }: StickerProps) {
  const material = useMemo(() => {
    const emissiveIntensity = slot.project
      ? slot.edgeType === 'center'
        ? tokens.stickerEmissive.default
        : tokens.stickerEmissive.featured
      : tokens.stickerEmissive.reserved;
    const uv = atlas.uvFor(stickerIndex);

    const stickerMaterial = new MeshStandardMaterial({
      map: atlas.texture,
      roughness: tokens.stickerRoughness,
      metalness: tokens.stickerMetalness,
      envMapIntensity: tokens.stickerEnvMapIntensity,
      emissive: tokens.stickerHoverRim,
      emissiveIntensity: Math.min(MAX_EMISSIVE_INTENSITY, emissiveIntensity),
      alphaTest: 0.5,
      transparent: false,
      depthWrite: true,
    });

    const atlasTransform = new Vector4(uv.offset[0], uv.offset[1], uv.repeat[0], uv.repeat[1]);

    // All 54 stickers share one geometry and one atlas texture. Each material
    // carries its own cell transform so the map samples only its own cell.
    stickerMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uAtlasTransform = { value: atlasTransform };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec4 uAtlasTransform;')
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = uv * uAtlasTransform.zw + uAtlasTransform.xy;\n#endif',
        );
    };
    stickerMaterial.customProgramCacheKey = () => 'sticker-atlas-cell';

    return stickerMaterial;
  }, [atlas, slot, stickerIndex, tokens]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh
      geometry={stickerGeometry}
      material={material}
      position={position}
      quaternion={quaternion}
      dispose={null}
    />
  );
}

export default memo(StickerMesh);
