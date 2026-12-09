import type { PtcFile } from "@/lib/ptc/file";
import { CHR_TILE_COUNT, TILE_PIXELS, TILE_SIZE, decodeChr } from "@/lib/viewers/chr";
import { PALETTE_SIZE, type Rgb } from "@/lib/viewers/col";
import { GRP_HEIGHT, GRP_WIDTH, decodeGrp } from "@/lib/viewers/grp";
import { indexedToRgba } from "@/lib/viewers/render";
import { SCR_TILES, decodeScr, scrTile } from "@/lib/viewers/scr";

export type PixelImage = { width: number; height: number; rgba: Uint8ClampedArray };

export const CHR_TILES_PER_ROW = 16;
const SCR_PIXELS = SCR_TILES * TILE_SIZE;
const COLORS_PER_BANK = 16;
const CHANNELS = 4;
const OPAQUE = 255;

export function chrImage(file: PtcFile, palette: Rgb[]): PixelImage {
  const pixels = decodeChr(file.data);
  const width = CHR_TILES_PER_ROW * TILE_SIZE;
  const height = (CHR_TILE_COUNT / CHR_TILES_PER_ROW) * TILE_SIZE;
  const indices = new Uint8Array(width * height);
  for (let tile = 0; tile < CHR_TILE_COUNT; tile++) {
    const originX = (tile % CHR_TILES_PER_ROW) * TILE_SIZE;
    const originY = Math.floor(tile / CHR_TILES_PER_ROW) * TILE_SIZE;
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        indices[(originY + y) * width + originX + x] = pixels[tile * TILE_PIXELS + y * TILE_SIZE + x];
      }
    }
  }

  return { width, height, rgba: indexedToRgba(indices, palette) };
}

export function grpImage(file: PtcFile, palette: Rgb[]): PixelImage {
  return { width: GRP_WIDTH, height: GRP_HEIGHT, rgba: indexedToRgba(decodeGrp(file.data), palette) };
}

// Draws the 64x64 tile layer using the tile graphics from `tiles`.
export function scrImage(file: PtcFile, palette: Rgb[], tiles: PtcFile): PixelImage {
  const graphics = decodeChr(tiles.data);
  const values = decodeScr(file.data);
  const rgba = new Uint8ClampedArray(SCR_PIXELS * SCR_PIXELS * CHANNELS);
  for (let cellY = 0; cellY < SCR_TILES; cellY++) {
    for (let cellX = 0; cellX < SCR_TILES; cellX++) {
      const cell = scrTile(values[cellY * SCR_TILES + cellX]);
      const character = cell.character % CHR_TILE_COUNT;
      for (let py = 0; py < TILE_SIZE; py++) {
        for (let px = 0; px < TILE_SIZE; px++) {
          const sourceX = cell.horizontalFlip ? TILE_SIZE - 1 - px : px;
          const sourceY = cell.verticalFlip ? TILE_SIZE - 1 - py : py;
          const index = graphics[character * TILE_PIXELS + sourceY * TILE_SIZE + sourceX];
          const color = palette[(cell.palette * COLORS_PER_BANK + index) % PALETTE_SIZE];
          const offset = ((cellY * TILE_SIZE + py) * SCR_PIXELS + cellX * TILE_SIZE + px) * CHANNELS;
          rgba[offset] = color.r;
          rgba[offset + 1] = color.g;
          rgba[offset + 2] = color.b;
          rgba[offset + 3] = OPAQUE;
        }
      }
    }
  }

  return { width: SCR_PIXELS, height: SCR_PIXELS, rgba };
}
