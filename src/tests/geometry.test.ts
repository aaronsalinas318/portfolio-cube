import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { STICKER_OFFSET, stickerTransform } from '@/lib/cube/geometry';
import { CUBE_FACES, type CubeFace, type StickerCoord } from '@/lib/projects/types';

const grid = [0, 1, 2] as const;
const TOLERANCE = 1e-6;

const FACE_NORMALS: Record<CubeFace, [number, number, number]> = {
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
  U: [0, 1, 0],
  D: [0, -1, 0],
};

function expectPosition(
  actual: [number, number, number],
  expected: [number, number, number],
): void {
  expect(actual[0]).toBeCloseTo(expected[0], 6);
  expect(actual[1]).toBeCloseTo(expected[1], 6);
  expect(actual[2]).toBeCloseTo(expected[2], 6);
}

describe('stickerTransform', () => {
  it('matches the documented anchor transforms', () => {
    expectPosition(stickerTransform('F', 1, 1).position, [0, 0, 1.515]);
    expectPosition(stickerTransform('U', 0, 0).position, [-1, 1.515, -1]);
    expectPosition(stickerTransform('R', 2, 2).position, [1.515, -1, -1]);
    expect(STICKER_OFFSET).toBe(1.515);
  });

  it('keeps row and column orientation consistent from outside each face', () => {
    expectPosition(stickerTransform('F', 0, 0).position, [-1, 1, 1.515]);
    expectPosition(stickerTransform('F', 2, 2).position, [1, -1, 1.515]);
    expectPosition(stickerTransform('B', 0, 0).position, [1, 1, -1.515]);
    expectPosition(stickerTransform('U', 2, 2).position, [1, 1.515, 1]);
    expectPosition(stickerTransform('D', 0, 0).position, [-1, -1.515, 1]);
    expectPosition(stickerTransform('L', 0, 0).position, [-1.515, 1, -1]);
    expectPosition(stickerTransform('R', 0, 0).position, [1.515, 1, 1]);
  });

  it('maps local +Z to the outward normal of every face', () => {
    for (const face of CUBE_FACES) {
      for (const row of grid as readonly StickerCoord[]) {
        for (const col of grid as readonly StickerCoord[]) {
          const { quaternion } = stickerTransform(face, row, col);
          const normal = new Vector3(0, 0, 1).applyQuaternion(
            new Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]),
          );
          const expected = FACE_NORMALS[face];

          expect(normal.x, `${face}${row}${col} normal x`).toBeCloseTo(expected[0], TOLERANCE);
          expect(normal.y, `${face}${row}${col} normal y`).toBeCloseTo(expected[1], TOLERANCE);
          expect(normal.z, `${face}${row}${col} normal z`).toBeCloseTo(expected[2], TOLERANCE);
        }
      }
    }
  });

  it('places all 54 stickers at unique cube-surface positions', () => {
    const keys = new Set<string>();

    for (const face of CUBE_FACES) {
      for (const row of grid as readonly StickerCoord[]) {
        for (const col of grid as readonly StickerCoord[]) {
          const { position } = stickerTransform(face, row, col);
          keys.add(position.map((value) => value.toFixed(3)).join(','));
        }
      }
    }

    expect(keys.size).toBe(54);
  });
});
