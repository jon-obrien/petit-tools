import { TILE_PIXELS, TILE_SIZE } from "@/lib/viewers/chr";
import { CHR_TILES_PER_ROW } from "@/lib/viewers/images";

const PIXELS_PER_BYTE = 2;
const BYTES_PER_ROW = TILE_SIZE / PIXELS_PER_BYTE;
export const BYTES_PER_TILE = TILE_PIXELS / PIXELS_PER_BYTE;
const NIBBLE_BITS = 4;
const NIBBLE_MASK = 0x0f;

function locate(tile: number, x: number, y: number) {
  return {
    offset: tile * BYTES_PER_TILE + y * BYTES_PER_ROW + (x >> 1),
    shift: x & 1 ? NIBBLE_BITS : 0,
  };
}

export function pixelValue(data: Uint8Array, tile: number, x: number, y: number) {
  const { offset, shift } = locate(tile, x, y);
  return (data[offset] >> shift) & NIBBLE_MASK;
}

// Returns a copy with one pixel changed. Returns `data` itself when the pixel already has that value.
export function setPixel(data: Uint8Array, tile: number, x: number, y: number, value: number) {
  if (pixelValue(data, tile, x, y) === value) return data;
  const { offset, shift } = locate(tile, x, y);
  const next = data.slice();
  next[offset] = (data[offset] & ~(NIBBLE_MASK << shift)) | (value << shift);
  return next;
}

// Palette indices (0-15) for one tile, row by row.
export function tileIndices(data: Uint8Array, tile: number) {
  const indices = new Uint8Array(TILE_PIXELS);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      indices[y * TILE_SIZE + x] = pixelValue(data, tile, x, y);
    }
  }
  return indices;
}

// A region is a square of tiles, `size` tiles on a side, whose top-left tile is `first`.
export function clampRegionTile(first: number, size: number) {
  const column = Math.min(first % CHR_TILES_PER_ROW, CHR_TILES_PER_ROW - size);
  const row = Math.min(Math.floor(first / CHR_TILES_PER_ROW), CHR_TILES_PER_ROW - size);
  return row * CHR_TILES_PER_ROW + column;
}

// The tile and the pixel within it for a point in a region, in region pixels.
export function locateInRegion(first: number, px: number, py: number) {
  const row = Math.floor(first / CHR_TILES_PER_ROW) + Math.floor(py / TILE_SIZE);
  const column = (first % CHR_TILES_PER_ROW) + Math.floor(px / TILE_SIZE);
  return { tile: row * CHR_TILES_PER_ROW + column, x: px % TILE_SIZE, y: py % TILE_SIZE };
}

// A region pixel as a position on the whole sheet (128 pixels wide).
export function sheetPixelOf(first: number, px: number, py: number) {
  const { tile, x, y } = locateInRegion(first, px, py);
  return {
    x: (tile % CHR_TILES_PER_ROW) * TILE_SIZE + x,
    y: Math.floor(tile / CHR_TILES_PER_ROW) * TILE_SIZE + y,
  };
}

// The region pixel for a sheet pixel, or null when the region doesn't contain it.
export function regionPixelOf(first: number, size: number, sx: number, sy: number) {
  const x = sx - (first % CHR_TILES_PER_ROW) * TILE_SIZE;
  const y = sy - Math.floor(first / CHR_TILES_PER_ROW) * TILE_SIZE;
  const span = size * TILE_SIZE;
  if (x < 0 || y < 0 || x >= span || y >= span) return null;
  return { x, y };
}

export function regionPixelValue(data: Uint8Array, first: number, px: number, py: number) {
  const { tile, x, y } = locateInRegion(first, px, py);
  return pixelValue(data, tile, x, y);
}

export function paintRegionPixel(data: Uint8Array, first: number, px: number, py: number, value: number) {
  const { tile, x, y } = locateInRegion(first, px, py);
  return setPixel(data, tile, x, y, value);
}

// Palette indices for a region, row by row.
export function regionIndices(data: Uint8Array, first: number, size: number) {
  const span = size * TILE_SIZE;
  const indices = new Uint8Array(span * span);
  for (let py = 0; py < span; py++) {
    for (let px = 0; px < span; px++) {
      indices[py * span + px] = regionPixelValue(data, first, px, py);
    }
  }
  return indices;
}
