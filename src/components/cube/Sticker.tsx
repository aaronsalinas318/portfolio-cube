import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { MeshStandardMaterial, PlaneGeometry, Vector4, type Mesh } from 'three';

import { STICKER_SIZE, type QuaternionTuple, type Vec3 } from '@/lib/cube/geometry';
import type { PointerSample } from '@/lib/cube/pointer';
import type { StickerAtlas } from '@/lib/cube/textures';
import type { StickerId, StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

const MAX_EMISSIVE_INTENSITY = 0.3;
const HOVER_DURATION_SECONDS = 0.12;
const HOVER_SCALE = 1.035;

const stickerGeometry = new PlaneGeometry(STICKER_SIZE, STICKER_SIZE);

export type StickerHoverStart = (
  slot: StickerSlot,
  clientX: number,
  clientY: number,
  resetHover: () => void,
) => void;

export type StickerPointerDown = (stickerId: StickerId, sample: PointerSample) => void;

interface StickerProps {
  slot: StickerSlot;
  stickerIndex: number;
  position: Vec3;
  quaternion: QuaternionTuple;
  atlas: StickerAtlas;
  tokens: ThemeTokens;
  finePointer: boolean;
  reducedMotion: boolean;
  onHoverStart: StickerHoverStart;
  onHoverEnd: (stickerId: StickerId) => void;
  onPointerDown: StickerPointerDown;
}

function StickerMesh({
  slot,
  stickerIndex,
  position,
  quaternion,
  atlas,
  tokens,
  finePointer,
  reducedMotion,
  onHoverStart,
  onHoverEnd,
  onPointerDown,
}: StickerProps) {
  const meshRef = useRef<Mesh>(null);
  const hoveredRef = useRef(false);
  const hoverFactorRef = useRef(0);
  const lastReducedMotionRef = useRef<boolean | null>(null);

  const baseEmissiveIntensity = useMemo(() => {
    const intensity = slot.project
      ? slot.edgeType === 'center'
        ? tokens.stickerEmissive.default
        : tokens.stickerEmissive.featured
      : tokens.stickerEmissive.reserved;
    return Math.min(MAX_EMISSIVE_INTENSITY, intensity);
  }, [slot.edgeType, slot.project, tokens.stickerEmissive]);

  const hoveredEmissiveIntensity = Math.min(MAX_EMISSIVE_INTENSITY, tokens.stickerEmissive.hovered);

  const material = useMemo(() => {
    const uv = atlas.uvFor(stickerIndex);

    const stickerMaterial = new MeshStandardMaterial({
      map: atlas.texture,
      roughness: tokens.stickerRoughness,
      metalness: tokens.stickerMetalness,
      envMapIntensity: tokens.stickerEnvMapIntensity,
      emissive: tokens.stickerHoverRim,
      emissiveIntensity: baseEmissiveIntensity,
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
  }, [atlas, baseEmissiveIntensity, stickerIndex, tokens]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh || !finePointer) {
      return;
    }

    const target = hoveredRef.current ? 1 : 0;
    let nextFactor = hoverFactorRef.current;
    if (reducedMotion) {
      nextFactor = target;
    } else if (nextFactor < target) {
      nextFactor = Math.min(target, nextFactor + delta / HOVER_DURATION_SECONDS);
    } else if (nextFactor > target) {
      nextFactor = Math.max(target, nextFactor - delta / HOVER_DURATION_SECONDS);
    }

    if (nextFactor === hoverFactorRef.current && lastReducedMotionRef.current === reducedMotion) {
      return;
    }
    hoverFactorRef.current = nextFactor;
    lastReducedMotionRef.current = reducedMotion;

    const base = hoveredRef.current ? hoveredEmissiveIntensity : baseEmissiveIntensity;
    const intensity = reducedMotion
      ? base
      : baseEmissiveIntensity + (hoveredEmissiveIntensity - baseEmissiveIntensity) * nextFactor;
    const frameMaterial = mesh.material as MeshStandardMaterial;
    frameMaterial.emissiveIntensity = Math.min(MAX_EMISSIVE_INTENSITY, intensity);
    mesh.scale.setScalar(reducedMotion ? 1 : 1 + (HOVER_SCALE - 1) * nextFactor);
  });

  const resetHover = useCallback(() => {
    hoveredRef.current = false;
  }, []);

  const handlePointerOver = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!slot.project || hoveredRef.current) {
        return;
      }
      event.stopPropagation();
      hoveredRef.current = true;
      onHoverStart(slot, event.nativeEvent.clientX, event.nativeEvent.clientY, resetHover);
    },
    [onHoverStart, resetHover, slot],
  );

  const handlePointerOut = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!slot.project || !hoveredRef.current) {
        return;
      }
      event.stopPropagation();
      hoveredRef.current = false;
      onHoverEnd(slot.id);
    },
    [onHoverEnd, slot.id, slot.project],
  );

  const handlePointerDown = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!slot.project) {
        return;
      }

      const native = event.nativeEvent;
      // Hit-testing only: do not stop propagation or capture the pointer, so
      // OrbitControls still receives the drag from the canvas listener.
      onPointerDown(slot.id, {
        x: native.clientX,
        y: native.clientY,
        time: native.timeStamp,
        pointerId: native.pointerId,
        button: native.button,
      });
    },
    [onPointerDown, slot.id, slot.project],
  );

  const interactive = finePointer && slot.project !== null;
  const selectable = slot.project !== null;

  return (
    <mesh
      ref={meshRef}
      geometry={stickerGeometry}
      material={material}
      position={position}
      quaternion={quaternion}
      dispose={null}
      onPointerDown={selectable ? handlePointerDown : undefined}
      onPointerOver={interactive ? handlePointerOver : undefined}
      onPointerOut={interactive ? handlePointerOut : undefined}
    />
  );
}

export default memo(StickerMesh);
