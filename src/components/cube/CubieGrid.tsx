import { PlaneGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { CUBIE_RADIUS, CUBIE_SIZE, STICKER_SIZE, stickerTransform } from '@/lib/cube/geometry';
import { CUBE_FACES, type CubeFace } from '@/lib/projects/types';
import { useTheme } from '@/theme';

const GRID = [-1, 0, 1] as const;
const STICKER_GRID = [0, 1, 2] as const;

const CUBIE_POSITIONS = GRID.flatMap((y) =>
  GRID.flatMap((x) => GRID.map((z) => [x, y, z] as const)),
);

const STICKERS = CUBE_FACES.flatMap((face) =>
  STICKER_GRID.flatMap((row) =>
    STICKER_GRID.map((col) => {
      const transform = stickerTransform(face, row, col);
      return {
        id: `${face}${row}${col}`,
        face,
        position: transform.position,
        quaternion: transform.quaternion,
      };
    }),
  ),
);

const cubieGeometry = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 4, CUBIE_RADIUS);
const stickerGeometry = new PlaneGeometry(STICKER_SIZE, STICKER_SIZE);

interface StickerMeshProps {
  face: CubeFace;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  palette: Readonly<Record<CubeFace, string>>;
  roughness: number;
  metalness: number;
  envMapIntensity: number;
}

function StickerMesh({
  face,
  position,
  quaternion,
  palette,
  roughness,
  metalness,
  envMapIntensity,
}: StickerMeshProps) {
  return (
    <mesh geometry={stickerGeometry} position={position} quaternion={quaternion}>
      <meshStandardMaterial
        color={palette[face]}
        roughness={roughness}
        metalness={metalness}
        envMapIntensity={envMapIntensity}
      />
    </mesh>
  );
}

export default function CubieGrid() {
  const { theme } = useTheme();
  const { tokens } = theme;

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

      {STICKERS.map((sticker) => (
        <StickerMesh
          key={sticker.id}
          face={sticker.face}
          position={sticker.position}
          quaternion={sticker.quaternion}
          palette={tokens.stickerPalette}
          roughness={tokens.stickerRoughness}
          metalness={tokens.stickerMetalness}
          envMapIntensity={tokens.stickerEnvMapIntensity}
        />
      ))}
    </group>
  );
}
