import { describe, expect, it } from 'vitest';

import {
  ATLAS_CELL_COUNT,
  ATLAS_CELL_SIZE,
  ATLAS_COLUMNS,
  ATLAS_HEIGHT,
  ATLAS_ROWS,
  ATLAS_WIDTH,
  atlasCellRect,
  uvForCell,
} from '@/lib/cube/uv';
import { planStickerAtlas } from '@/lib/cube/textures';
import { getProjects, getSlots } from '@/lib/projects';
import { ACTIVE_THEME } from '@/theme/registry';

const tokens = ACTIVE_THEME.tokens;

describe('sticker atlas layout', () => {
  it('uses a 7×8 grid of 128 px cells (896×1024)', () => {
    expect(ATLAS_COLUMNS).toBe(7);
    expect(ATLAS_ROWS).toBe(8);
    expect(ATLAS_CELL_SIZE).toBe(128);
    expect(ATLAS_WIDTH).toBe(896);
    expect(ATLAS_HEIGHT).toBe(1024);
    expect(ATLAS_CELL_COUNT).toBe(56);
  });

  it('maps cell indices to pixel rectangles in row-major order', () => {
    expect(atlasCellRect(0)).toEqual({ col: 0, row: 0, x: 0, y: 0, size: 128 });
    expect(atlasCellRect(6)).toEqual({ col: 6, row: 0, x: 768, y: 0, size: 128 });
    expect(atlasCellRect(7)).toEqual({ col: 0, row: 1, x: 0, y: 128, size: 128 });
    expect(atlasCellRect(55)).toEqual({ col: 6, row: 7, x: 768, y: 896, size: 128 });
  });

  it('maps cell indices to flipY-aware UV offsets and repeats', () => {
    const first = uvForCell(0);
    expect(first.repeat).toEqual([1 / 7, 1 / 8]);
    expect(first.offset[0]).toBeCloseTo(0, 10);
    expect(first.offset[1]).toBeCloseTo(1 - 1 / 8, 10);

    const nextRow = uvForCell(7);
    expect(nextRow.offset[0]).toBeCloseTo(0, 10);
    expect(nextRow.offset[1]).toBeCloseTo(1 - 2 / 8, 10);

    const last = uvForCell(55);
    expect(last.offset[0]).toBeCloseTo(6 / 7, 10);
    expect(last.offset[1]).toBeCloseTo(0, 10);
  });

  it('rejects out-of-range and non-integer cell indices', () => {
    expect(() => atlasCellRect(-1)).toThrow(RangeError);
    expect(() => atlasCellRect(56)).toThrow(RangeError);
    expect(() => atlasCellRect(1.5)).toThrow(RangeError);
    expect(() => uvForCell(56)).toThrow(RangeError);
  });
});

describe('planStickerAtlas', () => {
  it('assigns one cell index per slot and fits inside the atlas', () => {
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);

    expect(plan.slotCellIndices).toHaveLength(54);
    expect(plan.cells.length).toBeLessThanOrEqual(ATLAS_CELL_COUNT);
    expect(plan.cells.length).toBeLessThan(54);
    expect(
      plan.cells.every((cell) => cell.cellIndex >= 0 && cell.cellIndex < ATLAS_CELL_COUNT),
    ).toBe(true);
  });

  it('caches cells by category|glyph|edgeType so equal reserved cells are shared', () => {
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);

    const keys = plan.cells.map((cell) => cell.key);
    expect(new Set(keys).size).toBe(keys.length);

    const reservedSlots = slots
      .map((slot, index) => ({ slot, index }))
      .filter(({ slot }) => slot.project === null);
    const reservedCellIndices = new Set(
      reservedSlots.map(({ index }) => plan.slotCellIndices[index]),
    );
    // Every centre slot is bound in the seed dataset, so reserved slots collapse
    // to one cell per edge type they actually use (corner and edge).
    expect(reservedCellIndices.size).toBe(2);

    const cornerReservedKey = plan.cells.find((cell) => cell.key === 'reserved||corner');
    expect(cornerReservedKey).toMatchObject({
      kind: 'reserved',
      glyph: '',
      fill: tokens.stickerReserved,
      ink: tokens.textSecondary,
    });
  });

  it('draws project glyphs with face fill and checked ink', () => {
    const projects = getProjects();
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);

    const projectCells = plan.cells.filter((cell) => cell.kind !== 'reserved');
    expect(projectCells).toHaveLength(projects.length);

    const glyphs = projectCells.map((cell) => cell.glyph);
    expect(new Set(glyphs).size).toBe(projects.length);
    expect(glyphs.every((glyph) => /^\d{2}$/.test(glyph))).toBe(true);

    for (const [index, slot] of slots.entries()) {
      if (!slot.project) {
        continue;
      }
      const cell = plan.cells[plan.slotCellIndices[index] ?? -1];
      expect(cell).toBeDefined();
      expect(cell?.glyph).toBe(slot.glyph);
      expect(cell?.fill).toBe(tokens.stickerPalette[slot.face]);
      expect(cell?.ink).toBe(tokens.stickerInk[slot.face]);
      expect(cell?.kind).toBe(`project-${slot.edgeType}`);
    }
  });

  it('marks project corners and edges as featured cell art, not centres', () => {
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);
    const projectCells = plan.cells.filter((cell) => cell.kind !== 'reserved');

    expect(projectCells.filter((cell) => cell.kind === 'project-center')).toHaveLength(6);
    expect(projectCells.some((cell) => cell.kind === 'project-edge')).toBe(true);
    expect(projectCells.some((cell) => cell.kind === 'project-corner')).toBe(true);
  });
});
