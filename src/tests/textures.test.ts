import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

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
import { CENTER_LOGO_BY_FACE, STICKER_LOGOS } from '@/lib/cube/logos';
import { planStickerAtlas } from '@/lib/cube/textures';
import { getProjects, getSlots, type Project } from '@/lib/projects';
import { buildSlots } from '@/lib/projects/slots';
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
  it('assigns one default and filtered cell index per slot and fits inside the atlas', () => {
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);

    expect(plan.slotCellIndices).toHaveLength(54);
    expect(plan.filteredSlotCellIndices).toHaveLength(54);
    expect(plan.cells.length).toBeLessThanOrEqual(ATLAS_CELL_COUNT);
    expect(plan.cells.length).toBeLessThan(54);
    expect(
      plan.cells.every((cell) => cell.cellIndex >= 0 && cell.cellIndex < ATLAS_CELL_COUNT),
    ).toBe(true);
    expect(
      slots.every((slot, index) =>
        slot.project
          ? plan.filteredSlotCellIndices[index] !== null
          : plan.filteredSlotCellIndices[index] === null,
      ),
    ).toBe(true);
  });

  it('caches default and filtered cells so equal cells are shared', () => {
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
    // Reserved slots collapse to one blank cell per cube face plus one centre
    // logo cell for each face that carries a face mark (U, F, R and B).
    expect(reservedCellIndices.size).toBe(10);

    const frontReserved = plan.cells.find((cell) => cell.key === 'reserved|F');
    expect(frontReserved).toMatchObject({
      kind: 'reserved',
      variant: 'default',
      glyph: '',
      logo: null,
      fill: tokens.stickerPalette.F,
      ink: tokens.stickerInk.F,
    });

    for (const [index, slot] of slots.entries()) {
      if (slot.project) {
        continue;
      }
      const logoKey = slot.edgeType === 'center' ? CENTER_LOGO_BY_FACE[slot.face] : undefined;
      const expectedLogo = logoKey ? STICKER_LOGOS[logoKey].src : null;
      const cell = plan.cells[plan.slotCellIndices[index] ?? -1];
      expect(cell).toMatchObject({
        kind: 'reserved',
        variant: 'default',
        glyph: '',
        logo: expectedLogo,
        fill: tokens.stickerPalette[slot.face],
      });
    }
    expect(plan.filteredSlotCellIndices.every((cellIndex) => cellIndex === null)).toBe(false);
    expect(
      slots.every((slot, index) =>
        slot.project ? plan.filteredSlotCellIndices[index] !== null : true,
      ),
    ).toBe(true);
  });

  it('draws project glyphs with face fill and checked ink', () => {
    const projects = getProjects();
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);

    const projectCells = plan.cells.filter(
      (cell) => cell.kind !== 'reserved' && cell.variant === 'default',
    );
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
      expect(cell?.variant).toBe('default');

      const filteredIndex = plan.filteredSlotCellIndices[index];
      expect(filteredIndex).not.toBeNull();
      const filteredCell = plan.cells[filteredIndex ?? -1];
      expect(filteredCell).toMatchObject({
        kind: `project-${slot.edgeType}`,
        variant: 'filtered',
        glyph: slot.glyph,
        fill: tokens.stickerReserved,
        ink: tokens.textSecondary,
        logo: cell?.logo,
      });
      expect(filteredCell?.key).toBe(`${cell?.key}|filtered`);
    }
  });

  it('assigns configured center logos to centre stickers even when unbound', () => {
    const slots = getSlots();
    const plan = planStickerAtlas(slots, tokens);
    const logoCells = plan.cells.filter((cell) => cell.logo !== null);
    const expectedLogos = slots.flatMap((slot) => {
      const key = slot.edgeType === 'center' ? CENTER_LOGO_BY_FACE[slot.face] : undefined;
      return key ? [STICKER_LOGOS[key].src] : [];
    });

    expect(new Set(expectedLogos)).toEqual(
      new Set(Object.values(STICKER_LOGOS).map((logo) => logo.src)),
    );
    expect(new Set(logoCells.map((cell) => cell.logo))).toEqual(new Set(expectedLogos));
    expect(logoCells.every((cell) => cell.kind === 'reserved')).toBe(true);
    expect(
      plan.cells.filter((cell) => cell.kind !== 'reserved').every((cell) => cell.logo === null),
    ).toBe(true);

    for (const [index, slot] of slots.entries()) {
      if (slot.project) {
        continue;
      }
      const key = slot.edgeType === 'center' ? CENTER_LOGO_BY_FACE[slot.face] : undefined;
      const cell = plan.cells[plan.slotCellIndices[index] ?? -1];
      expect(cell?.logo).toBe(key ? STICKER_LOGOS[key].src : null);
    }

    for (const logo of Object.values(STICKER_LOGOS)) {
      expect(existsSync(resolve(process.cwd(), 'public', logo.src.replace(/^\//, '')))).toBe(true);
    }
  });

  it('keeps project corners, edges and centres in distinct cell kinds', () => {
    const makeProject = (slug: string, slot: Project['slot']): Project => ({
      slug,
      title: slug,
      summary: 'Sample project for atlas cell kinds.',
      description: ['Sample description.'],
      year: 2026,
      category: 'web',
      tech: ['react'],
      slot,
    });
    const slots = buildSlots(
      [makeProject('corner', 'F00'), makeProject('edge', 'F01'), makeProject('center', 'F11')],
      tokens,
    );
    const plan = planStickerAtlas(slots, tokens);
    const projectCells = plan.cells.filter(
      (cell) => cell.kind !== 'reserved' && cell.variant === 'default',
    );
    const filteredProjectCells = plan.cells.filter((cell) => cell.variant === 'filtered');

    expect(projectCells.filter((cell) => cell.kind === 'project-center')).toHaveLength(1);
    expect(projectCells.filter((cell) => cell.kind === 'project-edge')).toHaveLength(1);
    expect(projectCells.filter((cell) => cell.kind === 'project-corner')).toHaveLength(1);
    expect(filteredProjectCells.filter((cell) => cell.kind === 'project-center')).toHaveLength(1);
  });
});
