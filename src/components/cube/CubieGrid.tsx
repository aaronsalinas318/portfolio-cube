import { useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { isFilteredOut, isSameFilter, type ProjectFilter } from '@/lib/filters';
import { CUBIE_RADIUS, CUBIE_SIZE, stickerTransform } from '@/lib/cube/geometry';
import { getCenterLogoDefinition } from '@/lib/cube/logos';
import {
  disposeCachedStickerAtlas,
  getCachedStickerAtlas,
  type StickerAtlas,
} from '@/lib/cube/textures';
import { CUBE_FACES, type StickerId, type StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

import Sticker, { type StickerHoverStart, type StickerPointerDown } from './Sticker';

const GRID = [-1, 0, 1] as const;
const STICKER_GRID = [0, 1, 2] as const;
const MAX_ANISOTROPY = 4;

const CUBIE_POSITIONS = GRID.flatMap((y) =>
  GRID.flatMap((x) => GRID.map((z) => [x, y, z] as const)),
);

const TRANSFORMS_BY_SLOT = new Map(
  CUBE_FACES.flatMap((face) =>
    STICKER_GRID.flatMap((row) =>
      STICKER_GRID.map((col) => {
        const id = `${face}${row}${col}` as StickerId;
        return [id, stickerTransform(face, row, col)] as const;
      }),
    ),
  ),
);

const cubieGeometry = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 4, CUBIE_RADIUS);

interface CubieGridProps {
  slots: readonly StickerSlot[];
  tokens: ThemeTokens;
  themeId: string;
  finePointer: boolean;
  reducedMotion: boolean;
  filter: ProjectFilter | null;
  selectedStickerId: StickerId | null;
  onHoverStart: StickerHoverStart;
  onHoverEnd: (stickerId: StickerId) => void;
  onPointerDown: StickerPointerDown;
}

export default function CubieGrid({
  slots,
  tokens,
  themeId,
  finePointer,
  reducedMotion,
  filter,
  selectedStickerId,
  onHoverStart,
  onHoverEnd,
  onPointerDown,
}: CubieGridProps) {
  const gl = useThree((state) => state.gl);
  const anisotropy = Math.min(MAX_ANISOTROPY, Math.max(1, gl.capabilities.getMaxAnisotropy()));
  const cacheKey = `${themeId}:${anisotropy}`;
  const [atlas, setAtlas] = useState<StickerAtlas | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCachedStickerAtlas(cacheKey, { tokens, slots, anisotropy })
      .then((nextAtlas) => {
        if (!cancelled) {
          setAtlas(nextAtlas);
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to build sticker atlas', error);
      });

    return () => {
      cancelled = true;
      disposeCachedStickerAtlas(cacheKey);
    };
  }, [anisotropy, cacheKey, slots, tokens]);

  return (
    <group>
      {CUBIE_POSITIONS.map((position) => (
        <mesh
          key={position.join(':')}
          geometry={cubieGeometry}
          position={[position[0], position[1], position[2]]}
        >
          <meshStandardMaterial
            color={tokens.cubeCoreColor}
            roughness={tokens.cubeCoreRoughness}
            metalness={tokens.cubeCoreMetalness}
          />
        </mesh>
      ))}

      {atlas
        ? slots.map((slot, stickerIndex) => {
            const transform = TRANSFORMS_BY_SLOT.get(slot.id);
            if (!transform) {
              return null;
            }

            const logo = getCenterLogoDefinition(slot);
            const logoActive = logo !== null && isSameFilter(filter, logo.filter);

            return (
              <Sticker
                key={slot.id}
                slot={slot}
                stickerIndex={stickerIndex}
                position={transform.position}
                quaternion={transform.quaternion}
                atlas={atlas}
                tokens={tokens}
                finePointer={finePointer}
                reducedMotion={reducedMotion}
                selected={logo ? logoActive : slot.id === selectedStickerId}
                filtered={
                  logo === null && slot.project !== null && isFilteredOut(slot.project, filter)
                }
                onHoverStart={onHoverStart}
                onHoverEnd={onHoverEnd}
                onPointerDown={onPointerDown}
              />
            );
          })
        : null}
    </group>
  );
}
