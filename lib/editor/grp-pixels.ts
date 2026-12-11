import { GRP_WIDTH } from "@/lib/viewers/grp";
import { TILE_SIZE } from "@/lib/viewers/chr";

const SECTION_SIZE = 64;
const BLOCKS_PER_SIDE = SECTION_SIZE / TILE_SIZE;
const SECTIONS_ACROSS = GRP_WIDTH / SECTION_SIZE;
const BLOCK_PIXELS = TILE_SIZE * TILE_SIZE;
const SECTION_PIXELS = SECTION_SIZE * SECTION_SIZE;

// The byte that holds one image pixel. Pixels are stored in 8x8 blocks, grouped into 64x64 sections.
// Matches the order `decodeGrp` reads them in.
export function grpOffset(x: number, y: number) {
  const section = Math.floor(y / SECTION_SIZE) * SECTIONS_ACROSS + Math.floor(x / SECTION_SIZE);
  const inX = x % SECTION_SIZE;
  const inY = y % SECTION_SIZE;
  const block = Math.floor(inY / TILE_SIZE) * BLOCKS_PER_SIDE + Math.floor(inX / TILE_SIZE);
  const within = (inY % TILE_SIZE) * TILE_SIZE + (inX % TILE_SIZE);
  return section * SECTION_PIXELS + block * BLOCK_PIXELS + within;
}

// Returns a copy with one pixel changed. Returns `data` itself when the pixel already has that value.
export function setGrpPixel(data: Uint8Array, x: number, y: number, value: number) {
  const offset = grpOffset(x, y);
  if (data[offset] === value) return data;
  const next = data.slice();
  next[offset] = value;
  return next;
}
