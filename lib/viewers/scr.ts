export const SCR_TILES = 64;
// A tile number's top two bits pick one of four banks of 256 tiles. The low eight bits are the tile in the bank.
export const SCR_BANK_COUNT = 4;
export const SCR_BANK_TILES = 256;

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

// The byte offset of one cell. The 64x64 layer is stored as four 32x32 chunks (left to right, top to
// bottom), each chunk stored row by row.
export function scrOffset(x: number, y: number) {
  const chunk = (y >> CHUNK_SHIFT) * CHUNKS_ACROSS + (x >> CHUNK_SHIFT);
  const within = (y & CHUNK_MASK) * CHUNK_TILES + (x & CHUNK_MASK);
  return (chunk * CHUNK_TILES * CHUNK_TILES + within) * TILE_BYTES;
}

// Returns 16-bit tile values in row-major order.
export function decodeScr(data: Uint8Array): Uint16Array {
  const tiles = new Uint16Array(SCR_TILES * SCR_TILES);
  for (let y = 0; y < SCR_TILES; y++) {
    for (let x = 0; x < SCR_TILES; x++) {
      const offset = scrOffset(x, y);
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

// The inverse of scrTile.
export function encodeScrTile(cell: ScrTile): number {
  return (
    (cell.character & CHARACTER_MASK) |
    (Number(cell.horizontalFlip) << HORIZONTAL_FLIP_BIT) |
    (Number(cell.verticalFlip) << VERTICAL_FLIP_BIT) |
    ((cell.palette & PALETTE_MASK) << PALETTE_SHIFT)
  );
}

export function scrBankOf(character: number) {
  return Math.floor(character / SCR_BANK_TILES);
}

const FLIP_LABELS = { none: "None", horizontal: "Horizontal", vertical: "Vertical", both: "Horizontal and vertical" };

export function flipLabel(cell: ScrTile) {
  if (cell.horizontalFlip && cell.verticalFlip) return FLIP_LABELS.both;
  if (cell.horizontalFlip) return FLIP_LABELS.horizontal;
  if (cell.verticalFlip) return FLIP_LABELS.vertical;
  return FLIP_LABELS.none;
}
