export const ATLAS_COLUMNS = 7;
export const ATLAS_ROWS = 8;
export const ATLAS_CELL_SIZE = 128;
export const ATLAS_WIDTH = ATLAS_COLUMNS * ATLAS_CELL_SIZE;
export const ATLAS_HEIGHT = ATLAS_ROWS * ATLAS_CELL_SIZE;
export const ATLAS_CELL_COUNT = ATLAS_COLUMNS * ATLAS_ROWS;

export interface AtlasUv {
  offset: [number, number];
  repeat: [number, number];
}

export interface AtlasCellRect {
  col: number;
  row: number;
  x: number;
  y: number;
  size: number;
}

export function atlasCellRect(cellIndex: number): AtlasCellRect {
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= ATLAS_CELL_COUNT) {
    throw new RangeError(
      `Atlas cell index must be an integer between 0 and ${ATLAS_CELL_COUNT - 1}, received ${cellIndex}.`,
    );
  }

  const col = cellIndex % ATLAS_COLUMNS;
  const row = Math.floor(cellIndex / ATLAS_COLUMNS);
  return {
    col,
    row,
    x: col * ATLAS_CELL_SIZE,
    y: row * ATLAS_CELL_SIZE,
    size: ATLAS_CELL_SIZE,
  };
}

/**
 * Maps an atlas cell index to the UV offset/repeat for a shared plane geometry.
 * Textures have flipY enabled, so the first row of cells lives at the top of
 * texture space (`v = 1`).
 */
export function uvForCell(cellIndex: number): AtlasUv {
  const { col, row } = atlasCellRect(cellIndex);
  return {
    offset: [col / ATLAS_COLUMNS, 1 - (row + 1) / ATLAS_ROWS],
    repeat: [1 / ATLAS_COLUMNS, 1 / ATLAS_ROWS],
  };
}
