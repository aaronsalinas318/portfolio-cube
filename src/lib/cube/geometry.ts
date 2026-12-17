import type { CubeFace, StickerCoord } from '@/lib/projects/types';

export type Vec3 = [number, number, number];
export type QuaternionTuple = [number, number, number, number];

export const CUBIE_SIZE = 0.94;
export const CUBIE_RADIUS = 0.06;
export const STICKER_SIZE = 0.84;
/**
 * Sticker planes sit just outside the cube's 1.5 bounding envelope.
 * Cubie bodies end at 1.47, leaving 0.045 clearance beneath each sticker.
 */
export const STICKER_OFFSET = 1.515;

export interface StickerTransform {
  position: Vec3;
  quaternion: QuaternionTuple;
}

const HALF_SQRT = Math.SQRT1_2;

const FACE_QUATERNIONS: Record<CubeFace, QuaternionTuple> = {
  F: [0, 0, 0, 1],
  B: [0, 1, 0, 0],
  U: [-HALF_SQRT, 0, 0, HALF_SQRT],
  D: [HALF_SQRT, 0, 0, HALF_SQRT],
  R: [0, HALF_SQRT, 0, HALF_SQRT],
  L: [0, -HALF_SQRT, 0, HALF_SQRT],
};

/**
 * Maps a face/row/col sticker coordinate to its world transform.
 * Rows run top-to-bottom and columns left-to-right as seen from outside each face.
 */
export function stickerTransform(
  face: CubeFace,
  row: StickerCoord,
  col: StickerCoord,
): StickerTransform {
  const gridRow = row - 1;
  const gridCol = col - 1;
  let position: Vec3;

  switch (face) {
    case 'F':
      position = [gridCol, -gridRow, STICKER_OFFSET];
      break;
    case 'B':
      position = [-gridCol, -gridRow, -STICKER_OFFSET];
      break;
    case 'R':
      position = [STICKER_OFFSET, -gridRow, -gridCol];
      break;
    case 'L':
      position = [-STICKER_OFFSET, -gridRow, gridCol];
      break;
    case 'U':
      position = [gridCol, STICKER_OFFSET, gridRow];
      break;
    case 'D':
      position = [gridCol, -STICKER_OFFSET, -gridRow];
      break;
  }

  return { position, quaternion: [...FACE_QUATERNIONS[face]] };
}
