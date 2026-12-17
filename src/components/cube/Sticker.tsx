import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  Vector4,
  type Mesh,
} from 'three';

import { STICKER_SIZE, type QuaternionTuple, type Vec3 } from '@/lib/cube/geometry';
import type { PointerSample } from '@/lib/cube/pointer';
import type { StickerAtlas } from '@/lib/cube/textures';
import type { StickerId, StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

const MAX_EMISSIVE_INTENSITY = 0.3;
const HOVER_DURATION_SECONDS = 0.12;
const SELECTED_DURATION_SECONDS = 0.16;
const HOVER_SCALE = 1.035;
const SELECTED_PUSH_OUT = 0.03;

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
  selected: boolean;
  filtered: boolean;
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
  selected,
  filtered,
  onHoverStart,
  onHoverEnd,
  onPointerDown,
}: StickerProps) {
  const meshRef = useRef<Mesh>(null);
  const hoveredRef = useRef(false);
  const hoverFactorRef = useRef(0);
  const selectedFactorRef = useRef(selected ? 1 : 0);
  const lastReducedMotionRef = useRef<boolean | null>(null);
  const filteredVisual = filtered && !selected;
  const [atlasTransform] = useState(() => {
    const uv = atlas.uvFor(stickerIndex, filteredVisual);
    return new Vector4(uv.offset[0], uv.offset[1], uv.repeat[0], uv.repeat[1]);
  });

  const basePosition = useMemo(
    () => new Vector3(position[0], position[1], position[2]),
    [position],
  );

  const pushDirection = useMemo(
    () =>
      new Vector3(0, 0, 1)
        .applyQuaternion(new Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]))
        .normalize(),
    [quaternion],
  );

  const baseEmissiveIntensity = useMemo(() => {
    const intensity = filteredVisual
      ? tokens.stickerEmissive.filtered
      : slot.project
        ? slot.edgeType === 'center'
          ? tokens.stickerEmissive.default
          : tokens.stickerEmissive.featured
        : tokens.stickerEmissive.reserved;
    return Math.min(MAX_EMISSIVE_INTENSITY, intensity);
  }, [filteredVisual, slot.edgeType, slot.project, tokens.stickerEmissive]);

  const hoveredEmissiveIntensity = Math.min(MAX_EMISSIVE_INTENSITY, tokens.stickerEmissive.hovered);
  const selectedEmissiveIntensity = Math.min(
    MAX_EMISSIVE_INTENSITY,
    tokens.stickerEmissive.selected,
  );

  const material = useMemo(() => {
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
  }, [atlas, atlasTransform, baseEmissiveIntensity, tokens]);

  useEffect(
    () => () => {
      material.dispose();
    },
    [material],
  );

  useLayoutEffect(() => {
    const uv = atlas.uvFor(stickerIndex, filteredVisual);
    atlasTransform.set(uv.offset[0], uv.offset[1], uv.repeat[0], uv.repeat[1]);
  }, [atlas, atlasTransform, filteredVisual, stickerIndex]);

  useEffect(() => {
    if (filteredVisual) {
      hoveredRef.current = false;
    }
  }, [filteredVisual]);

  useEffect(() => {
    material.emissive.set(selected ? tokens.stickerSelectedRim : tokens.stickerHoverRim);
  }, [material, selected, tokens.stickerHoverRim, tokens.stickerSelectedRim]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }

    const selectedTarget = selected ? 1 : 0;
    const hoverTarget = hoveredRef.current && !selected && !filteredVisual ? 1 : 0;

    let nextSelected = selectedFactorRef.current;
    let nextHover = hoverFactorRef.current;

    if (reducedMotion) {
      nextSelected = selectedTarget;
      nextHover = hoverTarget;
    } else {
      if (nextSelected < selectedTarget) {
        nextSelected = Math.min(selectedTarget, nextSelected + delta / SELECTED_DURATION_SECONDS);
      } else if (nextSelected > selectedTarget) {
        nextSelected = Math.max(selectedTarget, nextSelected - delta / SELECTED_DURATION_SECONDS);
      }

      if (nextHover < hoverTarget) {
        nextHover = Math.min(hoverTarget, nextHover + delta / HOVER_DURATION_SECONDS);
      } else if (nextHover > hoverTarget) {
        nextHover = Math.max(hoverTarget, nextHover - delta / HOVER_DURATION_SECONDS);
      }
    }

    if (
      nextSelected === selectedFactorRef.current &&
      nextHover === hoverFactorRef.current &&
      lastReducedMotionRef.current === reducedMotion
    ) {
      return;
    }

    selectedFactorRef.current = nextSelected;
    hoverFactorRef.current = nextHover;
    lastReducedMotionRef.current = reducedMotion;

    const targetIntensity = selected
      ? selectedEmissiveIntensity
      : hoveredRef.current
        ? hoveredEmissiveIntensity
        : baseEmissiveIntensity;
    const intensity = reducedMotion
      ? targetIntensity
      : baseEmissiveIntensity +
        (selectedEmissiveIntensity - baseEmissiveIntensity) * nextSelected +
        (hoveredEmissiveIntensity - baseEmissiveIntensity) * nextHover * (1 - nextSelected);

    const frameMaterial = mesh.material as MeshStandardMaterial;
    frameMaterial.emissiveIntensity = Math.min(MAX_EMISSIVE_INTENSITY, intensity);
    mesh.scale.setScalar(reducedMotion ? 1 : 1 + (HOVER_SCALE - 1) * nextHover);
    mesh.position.copy(basePosition);
    if (!reducedMotion) {
      mesh.position.addScaledVector(pushDirection, SELECTED_PUSH_OUT * nextSelected);
    }
  });

  const resetHover = useCallback(() => {
    hoveredRef.current = false;
  }, []);

  const handlePointerOver = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      if (!slot.project || filtered || hoveredRef.current) {
        return;
      }
      event.stopPropagation();
      hoveredRef.current = true;
      onHoverStart(slot, event.nativeEvent.clientX, event.nativeEvent.clientY, resetHover);
    },
    [filtered, onHoverStart, resetHover, slot],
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

  const interactive = finePointer && slot.project !== null && !filtered;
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
