export const SCR_TILES = 64;

const CHUNK_TILES = 32;
const TILE_BYTES = 2;
const CHUNK_SHIFT = 5;
const CHUNK_MASK = CHUNK_TILES - 1;
const CHUNKS_ACROSS = SCR_TILES / CHUNK_TILES;
const CHARACTER_MASK = 0x3ff;
const HORIZONTAL_FLIP_BIT = 10;
const VERTICAL_FLIP_BIT = 11;
const PALETTE_SHIFT = 12;
const PALETTE_MASK = 0xf;

export type ScrTile = {
  character: number;
  horizontalFlip: boolean;
  verticalFlip: boolean;
  palette: number;
};

// The 64x64 layer is stored as four 32x32 chunks (left to right, top to bottom),
// each chunk stored row by row. Returns 16-bit tile values in row-major order.
export function decodeScr(data: Uint8Array): Uint16Array {
  const tiles = new Uint16Array(SCR_TILES * SCR_TILES);
  for (let y = 0; y < SCR_TILES; y++) {
    for (let x = 0; x < SCR_TILES; x++) {
      const chunk = (y >> CHUNK_SHIFT) * CHUNKS_ACROSS + (x >> CHUNK_SHIFT);
      const within = (y & CHUNK_MASK) * CHUNK_TILES + (x & CHUNK_MASK);
      const offset = (chunk * CHUNK_TILES * CHUNK_TILES + within) * TILE_BYTES;
      tiles[y * SCR_TILES + x] = data[offset] | (data[offset + 1] << 8);
    }
  }

  return tiles;
}

// Bit layout is provisional until it is checked on the device.
export function scrTile(value: number): ScrTile {
  return {
    character: value & CHARACTER_MASK,
    horizontalFlip: Boolean((value >> HORIZONTAL_FLIP_BIT) & 1),
    verticalFlip: Boolean((value >> VERTICAL_FLIP_BIT) & 1),
    palette: (value >> PALETTE_SHIFT) & PALETTE_MASK,
  };
}
