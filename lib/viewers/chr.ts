export const CHR_TILE_COUNT = 256;
export const TILE_SIZE = 8;
export const TILE_PIXELS = TILE_SIZE * TILE_SIZE;

const PIXELS_PER_BYTE = 2;
const BYTES_PER_ROW = TILE_SIZE / PIXELS_PER_BYTE;
const BYTES_PER_TILE = TILE_PIXELS / PIXELS_PER_BYTE;
const NIBBLE_BITS = 4;
const NIBBLE_MASK = 0x0f;

// Returns palette indices (0-15) for all 256 tiles, TILE_PIXELS per tile, row by row.
export function decodeChr(data: Uint8Array): Uint8Array {
  const pixels = new Uint8Array(CHR_TILE_COUNT * TILE_PIXELS);
  for (let tile = 0; tile < CHR_TILE_COUNT; tile++) {
    const base = tile * BYTES_PER_TILE;
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const byte = data[base + y * BYTES_PER_ROW + (x >> 1)];
        pixels[tile * TILE_PIXELS + y * TILE_SIZE + x] = x & 1 ? byte >> NIBBLE_BITS : byte & NIBBLE_MASK;
      }
    }
  }

  return pixels;
}
