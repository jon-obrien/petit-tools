import { TILE_SIZE } from "@/lib/viewers/chr";

export const GRP_WIDTH = 256;
export const GRP_HEIGHT = 192;

const SECTION_SIZE = 64;
const SECTIONS_DOWN = GRP_HEIGHT / SECTION_SIZE;
const SECTIONS_ACROSS = GRP_WIDTH / SECTION_SIZE;
const BLOCKS_PER_SECTION_SIDE = SECTION_SIZE / TILE_SIZE;

// The file stores the image as 8x8 blocks, grouped into 64x64 sections (4 across, 3 down).
// Returns row-major palette indices for the 256x192 image.
export function decodeGrp(data: Uint8Array): Uint8Array {
  const pixels = new Uint8Array(GRP_WIDTH * GRP_HEIGHT);
  let index = 0;
  for (let section = 0; section < SECTIONS_DOWN; section++) {
    for (let column = 0; column < SECTIONS_ACROSS; column++) {
      for (let blockRow = 0; blockRow < BLOCKS_PER_SECTION_SIDE; blockRow++) {
        for (let blockColumn = 0; blockColumn < BLOCKS_PER_SECTION_SIDE; blockColumn++) {
          for (let y = 0; y < TILE_SIZE; y++) {
            for (let x = 0; x < TILE_SIZE; x++) {
              const px =
                (section * SECTION_SIZE + blockRow * TILE_SIZE + y) * GRP_WIDTH +
                column * SECTION_SIZE +
                blockColumn * TILE_SIZE +
                x;
              pixels[px] = data[index++];
            }
          }
        }
      }
    }
  }

  return pixels;
}
