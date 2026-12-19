import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

import type { StickerSlot } from '@/lib/projects/types';
import type { ThemeTokens } from '@/theme/types';

import { getCenterLogoForSlot } from './logos';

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

export type StickerCellKind = 'project-corner' | 'project-edge' | 'project-center' | 'reserved';
export type StickerCellVariant = 'default' | 'filtered';

export interface StickerAtlasCell {
  cellIndex: number;
  key: string;
  kind: StickerCellKind;
  variant: StickerCellVariant;
  fill: string;
  ink: string;
  glyph: string;
  logo: string | null;
}

export interface StickerAtlasPlan {
  cells: StickerAtlasCell[];
  /** Slot index (0..53, `StickerSlot[]` order) to default atlas cell index. */
  slotCellIndices: number[];
  /** Slot index to filtered atlas cell index, or null for reserved slots. */
  filteredSlotCellIndices: Array<number | null>;
}

export interface StickerAtlas {
  texture: CanvasTexture;
  uvFor(stickerIndex: number, filtered?: boolean): AtlasUv;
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

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
): void {
  const width = image.naturalWidth || size;
  const height = image.naturalHeight || size;
  const scale = Math.min(size / width, size / height);
  const drawWidth = width * scale;
  const drawHeight = height * scale;

  ctx.drawImage(
    image,
    x + (size - drawWidth) / 2,
    y + (size - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
}

function drawCenterLogo(
  ctx: CanvasRenderingContext2D,
  cell: StickerAtlasCell,
  tokens: ThemeTokens,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
): void {
  const plateInset = 8;
  const plateSize = size - plateInset * 2;
  drawRoundedRectPath(ctx, x + plateInset, y + plateInset, plateSize, plateSize, 22);
  ctx.fillStyle = tokens.bgPrimary;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle =
    cell.variant === 'filtered' ? tokens.stickerFilteredAccent : tokens.borderSubtle;
  ctx.stroke();

  const logoSize = 96;
  const logoOffset = (size - logoSize) / 2;
  if (cell.variant === 'filtered') {
    ctx.globalAlpha = 0.4;
  }
  drawContainedImage(ctx, image, x + logoOffset, y + logoOffset, logoSize);
}

function drawStickerCell(
  ctx: CanvasRenderingContext2D,
  cell: StickerAtlasCell,
  tokens: ThemeTokens,
  logoImage: HTMLImageElement | null,
): void {
  const { x, y, size } = atlasCellRect(cell.cellIndex);
  const inset = CELL_INSET;
  const innerSize = size - inset * 2;

  ctx.save();
  drawRoundedRectPath(ctx, x + inset, y + inset, innerSize, innerSize, CELL_CORNER_RADIUS);
  ctx.fillStyle = cell.fill;
  ctx.fill();

  if (cell.kind === 'reserved' && !cell.logo) {
    // Reserved stickers stay face-coloured so the cube always reads as a
    // solved Rubik's cube; the blank face is the only reserved cue.
    ctx.restore();
    return;
  }

  if (cell.variant === 'filtered') {
    drawRoundedRectPath(
      ctx,
      x + RING_INSET,
      y + RING_INSET,
      size - RING_INSET * 2,
      size - RING_INSET * 2,
      CELL_CORNER_RADIUS - 4,
    );
    ctx.lineWidth = 3;
    ctx.strokeStyle = tokens.stickerFilteredAccent;
    ctx.stroke();
  }

  if (cell.logo && logoImage) {
    drawCenterLogo(ctx, cell, tokens, logoImage, x, y, size);
  } else if (cell.kind !== 'reserved') {
    if (cell.variant === 'filtered') {
      ctx.globalAlpha = 0.55;
    }
    drawCenteredGlyph(ctx, x, y, cell.glyph, cell.ink);
  }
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
  const filteredSlotCellIndices: Array<number | null> = [];

  const cellIndexFor = (slot: StickerSlot, variant: StickerCellVariant): number => {
    const logo = getCenterLogoForSlot(slot);
    const baseKey =
      slot.project === null
        ? logo
          ? `reserved|${slot.face}|logo`
          : `reserved|${slot.face}`
        : `${slot.project.category}|${slot.glyph}|${slot.edgeType}`;
    const key = variant === 'filtered' ? `${baseKey}|filtered` : baseKey;
    const existing = cellByKey.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const cellIndex = cells.length;
    if (cellIndex >= ATLAS_CELL_COUNT) {
      throw new Error(`Sticker atlas exceeded its ${ATLAS_CELL_COUNT} cells.`);
    }

    const filtered = variant === 'filtered';
    const faceFill = filtered ? tokens.stickerReserved : tokens.stickerPalette[slot.face];
    const faceInk = filtered ? tokens.textSecondary : tokens.stickerInk[slot.face];

    cells.push({
      cellIndex,
      key,
      kind: cellKindFor(slot),
      variant,
      fill: faceFill,
      ink: faceInk,
      glyph: slot.glyph,
      logo,
    });
    cellByKey.set(key, cellIndex);
    return cellIndex;
  };

  for (const slot of slots) {
    slotCellIndices.push(cellIndexFor(slot, 'default'));
    filteredSlotCellIndices.push(slot.project ? cellIndexFor(slot, 'filtered') : null);
  }

  return { cells, slotCellIndices, filteredSlotCellIndices };
}

const ATLAS_CACHE_NAME = 'portfolio-sticker-atlas-v1';
const ATLAS_CACHE_VERSION = 1;

function hashAtlasSignature(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function atlasCacheRequest(signature: string): Request {
  const url = new URL(`/_sticker-atlas/${signature}.png`, document.baseURI);
  return new Request(url.href);
}

function atlasSignature(plan: StickerAtlasPlan, tokens: ThemeTokens): string {
  const payload = {
    version: ATLAS_CACHE_VERSION,
    width: ATLAS_WIDTH,
    height: ATLAS_HEIGHT,
    cellSize: ATLAS_CELL_SIZE,
    fontQuery: STICKER_FONT_QUERY,
    fontWeight: STICKER_FONT_WEIGHT,
    chrome: [tokens.bgPrimary, tokens.borderSubtle, tokens.stickerFilteredAccent],
    cells: plan.cells.map((cell) => [
      cell.cellIndex,
      cell.key,
      cell.kind,
      cell.variant,
      cell.fill,
      cell.ink,
      cell.glyph,
      cell.logo,
    ]),
    slotCellIndices: plan.slotCellIndices,
    filteredSlotCellIndices: plan.filteredSlotCellIndices,
  };

  return hashAtlasSignature(JSON.stringify(payload));
}

async function readPersistedAtlas(signature: string): Promise<HTMLCanvasElement | null> {
  if (typeof caches === 'undefined' || typeof createImageBitmap === 'undefined') {
    return null;
  }

  try {
    const cache = await caches.open(ATLAS_CACHE_NAME);
    const response = await cache.match(atlasCacheRequest(signature));
    if (!response) {
      return null;
    }

    const bitmap = await createImageBitmap(await response.blob());
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_WIDTH;
    canvas.height = ATLAS_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      bitmap.close();
      return null;
    }

    ctx.clearRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  } catch {
    return null;
  }
}

async function persistAtlas(signature: string, canvas: HTMLCanvasElement): Promise<void> {
  if (typeof caches === 'undefined') {
    return;
  }

  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/png');
    });
    if (!blob) {
      return;
    }

    const cache = await caches.open(ATLAS_CACHE_NAME);
    await cache.put(
      atlasCacheRequest(signature),
      new Response(blob, { headers: { 'Content-Type': 'image/png' } }),
    );
  } catch {
    // Persistence is best effort; the freshly built atlas is still used.
  }
}

async function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') {
    return null;
  }

  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  try {
    await image.decode();
    return image;
  } catch {
    // A missing logo falls back to the project glyph; never abort atlas construction.
    return null;
  }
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
  const signature = atlasSignature(plan, tokens);
  let canvas = await readPersistedAtlas(signature);

  if (!canvas) {
    const logoSources = Array.from(
      new Set(plan.cells.flatMap((cell) => (cell.logo ? [cell.logo] : []))),
    );
    const [, loadedLogos] = await Promise.all([
      loadStickerFont(),
      Promise.all(logoSources.map(async (src) => [src, await loadLogoImage(src)] as const)),
    ]);
    const logoImages = new Map<string, HTMLImageElement>();
    for (const [src, image] of loadedLogos) {
      if (image) {
        logoImages.set(src, image);
      }
    }

    canvas = document.createElement('canvas');
    canvas.width = ATLAS_WIDTH;
    canvas.height = ATLAS_HEIGHT;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('Could not create a 2D context for the sticker atlas.');
    }

    ctx.clearRect(0, 0, ATLAS_WIDTH, ATLAS_HEIGHT);
    for (const cell of plan.cells) {
      drawStickerCell(ctx, cell, tokens, cell.logo ? (logoImages.get(cell.logo) ?? null) : null);
    }

    void persistAtlas(signature, canvas);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = Math.min(4, Math.max(1, anisotropy));
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;

  const uvCache = plan.slotCellIndices.map((cellIndex) => uvForCell(cellIndex));
  const filteredUvCache = plan.filteredSlotCellIndices.map((cellIndex) =>
    cellIndex === null ? null : uvForCell(cellIndex),
  );

  return {
    texture,
    uvFor(stickerIndex: number, filtered = false): AtlasUv {
      const uv = (filtered ? filteredUvCache[stickerIndex] : null) ?? uvCache[stickerIndex];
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
