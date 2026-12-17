import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

import type { StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

import {
  ATLAS_CELL_COUNT,
  ATLAS_CELL_SIZE,
  ATLAS_HEIGHT,
  ATLAS_WIDTH,
  atlasCellRect,
  uvForCell,
  type AtlasUv,
} from './uv';

export const STICKER_FONT_STACK = "'Rubik', system-ui, -apple-system, sans-serif";
export const STICKER_FONT_WEIGHT = 600;
export const STICKER_FONT_QUERY = '600 128px Rubik';
export const STICKER_FONT_TIMEOUT_MS = 1000;
const GLYPH_FONT_SIZE = 56;
const CELL_CORNER_RADIUS = 18;
const CELL_INSET = 1;
const RING_INSET = 7;
const RESERVED_BORDER_INSET = 9;
const RESERVED_DOT_RADIUS = 7;

export type StickerCellKind = 'project-corner' | 'project-edge' | 'project-center' | 'reserved';

export interface StickerAtlasCell {
  cellIndex: number;
  key: string;
  kind: StickerCellKind;
  fill: string;
  ink: string;
  glyph: string;
}

export interface StickerAtlasPlan {
  cells: StickerAtlasCell[];
  /** Slot index (0..53, `StickerSlot[]` order) to atlas cell index. */
  slotCellIndices: number[];
}

export interface StickerAtlas {
  texture: CanvasTexture;
  uvFor(stickerIndex: number): AtlasUv;
  dispose(): void;
}

export interface BuildStickerAtlasOptions {
  tokens: ThemeTokens;
  slots: readonly StickerSlot[];
  anisotropy?: number;
}

const FALLBACK_GLYPH_METRICS = {
  actualBoundingBoxLeft: 0,
  actualBoundingBoxRight: 0,
  actualBoundingBoxAscent: 0,
  actualBoundingBoxDescent: 0,
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCenteredGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  glyph: string,
  ink: string,
): void {
  ctx.save();
  ctx.font = `${STICKER_FONT_WEIGHT} ${GLYPH_FONT_SIZE}px ${STICKER_FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;

  const metrics = ctx.measureText(glyph);
  const {
    actualBoundingBoxLeft = FALLBACK_GLYPH_METRICS.actualBoundingBoxLeft,
    actualBoundingBoxRight = FALLBACK_GLYPH_METRICS.actualBoundingBoxRight,
    actualBoundingBoxAscent = FALLBACK_GLYPH_METRICS.actualBoundingBoxAscent,
    actualBoundingBoxDescent = FALLBACK_GLYPH_METRICS.actualBoundingBoxDescent,
  } = metrics;

  // measureText() gives the visual bounding box around the alignment point;
  // offset it so the visible glyph, not just its advance box, is centred.
  const offsetX = (actualBoundingBoxLeft - actualBoundingBoxRight) / 2;
  const offsetY = (actualBoundingBoxAscent - actualBoundingBoxDescent) / 2;
  const center = ATLAS_CELL_SIZE / 2;

  ctx.fillText(glyph, x + center + offsetX, y + center + offsetY);
  ctx.restore();
}

function drawStickerCell(
  ctx: CanvasRenderingContext2D,
  cell: StickerAtlasCell,
  tokens: ThemeTokens,
): void {
  const { x, y, size } = atlasCellRect(cell.cellIndex);
  const inset = CELL_INSET;
  const innerSize = size - inset * 2;

  ctx.save();
  drawRoundedRectPath(ctx, x + inset, y + inset, innerSize, innerSize, CELL_CORNER_RADIUS);
  ctx.fillStyle = cell.fill;
  ctx.fill();

  if (cell.kind === 'reserved') {
    drawRoundedRectPath(
      ctx,
      x + RESERVED_BORDER_INSET,
      y + RESERVED_BORDER_INSET,
      size - RESERVED_BORDER_INSET * 2,
      size - RESERVED_BORDER_INSET * 2,
      CELL_CORNER_RADIUS - 5,
    );
    ctx.lineWidth = 2;
    ctx.strokeStyle = tokens.borderSubtle;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, RESERVED_DOT_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = cell.ink;
    ctx.fill();
    ctx.restore();
    return;
  }

  if (cell.kind !== 'project-center') {
    // A dark halo keeps the gold cue legible on the gold Web face too.
    const ringX = x + RING_INSET;
    const ringY = y + RING_INSET;
    const ringSize = size - RING_INSET * 2;
    const ringRadius = CELL_CORNER_RADIUS - 4;

    drawRoundedRectPath(ctx, ringX, ringY, ringSize, ringSize, ringRadius);
    ctx.lineWidth = 6;
    ctx.strokeStyle = tokens.bgPrimary;
    ctx.stroke();

    drawRoundedRectPath(ctx, ringX, ringY, ringSize, ringSize, ringRadius);
    ctx.lineWidth = 3;
    ctx.strokeStyle = tokens.accentPrimary;
    ctx.stroke();

    // Small corner notch paired with the ring as the featured cue.
    const notchInset = RING_INSET + 4;
    const notchSize = 16;
    ctx.beginPath();
    ctx.moveTo(x + size - notchInset, y + notchInset);
    ctx.lineTo(x + size - notchInset - notchSize, y + notchInset);
    ctx.lineTo(x + size - notchInset, y + notchInset + notchSize);
    ctx.closePath();
    ctx.fillStyle = tokens.accentPrimary;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = tokens.bgPrimary;
    ctx.stroke();
  }

  drawCenteredGlyph(ctx, x, y, cell.glyph, cell.ink);
  ctx.restore();
}

function cellKindFor(slot: StickerSlot): StickerCellKind {
  if (!slot.project) {
    return 'reserved';
  }
  return `project-${slot.edgeType}` as StickerCellKind;
}

export function planStickerAtlas(
  slots: readonly StickerSlot[],
  tokens: ThemeTokens,
): StickerAtlasPlan {
  const cells: StickerAtlasCell[] = [];
  const cellByKey = new Map<string, number>();
  const slotCellIndices: number[] = [];

  for (const slot of slots) {
    const category = slot.project?.category ?? 'reserved';
    const key = `${category}|${slot.glyph}|${slot.edgeType}`;
    let cellIndex = cellByKey.get(key);

    if (cellIndex === undefined) {
      cellIndex = cells.length;
      if (cellIndex >= ATLAS_CELL_COUNT) {
        throw new Error(`Sticker atlas exceeded its ${ATLAS_CELL_COUNT} cells.`);
      }

      const faceFill = slot.project ? tokens.stickerPalette[slot.face] : tokens.stickerReserved;
      const faceInk = slot.project ? tokens.stickerInk[slot.face] : tokens.textSecondary;
      cells.push({
        cellIndex,
        key,
        kind: cellKindFor(slot),
        fill: faceFill,
        ink: faceInk,
        glyph: slot.glyph,
      });
      cellByKey.set(key, cellIndex);
    }

    slotCellIndices.push(cellIndex);
  }

  return { cells, slotCellIndices };
}

async function loadStickerFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) {
    return;
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      document.fonts.load(STICKER_FONT_QUERY),
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, STICKER_FONT_TIMEOUT_MS);
      }),
    ]);
  } catch {
    // Draw with the shared fallback stack; never abort atlas construction.
  } finally {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  }
}

export async function buildStickerAtlas({
  tokens,
  slots,
  anisotropy = 1,
}: BuildStickerAtlasOptions): Promise<StickerAtlas> {
  if (typeof document === 'undefined') {
    throw new Error('Sticker atlas can only be built in a browser environment.');
  }

  const plan = planStickerAtlas(slots, tokens);
  await loadStickerFont();

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    throw new Error('Could not create a 2D context for the sticker atlas.');
  }

  ctx.clearRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);
  for (const cell of plan.cells) {
    drawStickerCell(ctx, cell, tokens);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(4, Math.max(1, anisotropy));
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;

  const uvCache = plan.slotCellIndices.map((cellIndex) => uvForCell(cellIndex));

  return {
    texture,
    uvFor(stickerIndex: number): AtlasUv {
      const uv = uvCache[stickerIndex];
      if (!uv) {
        throw new RangeError(
          `Sticker index must be between 0 and ${uvCache.length - 1}, received ${stickerIndex}.`,
        );
      }
      return uv;
    },
    dispose(): void {
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

const atlasCache = new Map<string, Promise<StickerAtlas>>();

export function getCachedStickerAtlas(
  cacheKey: string,
  options: BuildStickerAtlasOptions,
): Promise<StickerAtlas> {
  const existing = atlasCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const pending = buildStickerAtlas(options).catch((error: unknown) => {
    if (atlasCache.get(cacheKey) === pending) {
      atlasCache.delete(cacheKey);
    }
    throw error;
  });
  atlasCache.set(cacheKey, pending);
  return pending;
}

export function disposeCachedStickerAtlas(cacheKey: string): void {
  const pending = atlasCache.get(cacheKey);
  if (!pending) {
    return;
  }

  atlasCache.delete(cacheKey);
  void pending.then(
    (atlas) => atlas.dispose(),
    () => {
      // Failed builds have no texture to release.
    },
  );
}
