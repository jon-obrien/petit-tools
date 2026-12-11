import type { PtcFile } from "@/lib/ptc/file";
import { CHR_TILE_COUNT, TILE_PIXELS, TILE_SIZE, decodeChr } from "@/lib/viewers/chr";
import { PALETTE_SIZE, type Rgb } from "@/lib/viewers/col";
import { GRP_HEIGHT, GRP_WIDTH, decodeGrp } from "@/lib/viewers/grp";
import { indexedToRgba, showTransparency } from "@/lib/viewers/render";
import { SCR_BANK_TILES, SCR_TILES, decodeScr, scrBankOf, scrTile } from "@/lib/viewers/scr";

export type PixelImage = { width: number; height: number; rgba: Uint8ClampedArray };

export const CHR_TILES_PER_ROW = 16;
const SCR_PIXELS = SCR_TILES * TILE_SIZE;
const COLORS_PER_BANK = 16;
const CHANNELS = 4;
const OPAQUE = 255;

export function chrImage(file: PtcFile, palette: Rgb[], showTransparent = false, paletteOffset = 0): PixelImage {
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

  const rgba = indexedToRgba(indices, palette, paletteOffset);
  return { width, height, rgba: showTransparent ? showTransparency(rgba, indices, width) : rgba };
}

export function grpImage(file: PtcFile, palette: Rgb[], showTransparent = false): PixelImage {
  const indices = decodeGrp(file.data);
  const rgba = indexedToRgba(indices, palette);
  return {
    width: GRP_WIDTH,
    height: GRP_HEIGHT,
    rgba: showTransparent ? showTransparency(rgba, indices, GRP_WIDTH) : rgba,
  };
}

// Draws the 64x64 tile layer. Each cell takes its tile from the bank its tile number points to. A cell whose
// bank has no file is left transparent. With `transparentPen`, pen 0 is left transparent, so a layer drawn
// over another shows the one below. With `showTransparent`, pen 0 is drawn as a checkerboard instead.
export function scrImage(
  file: PtcFile,
  palette: Rgb[],
  banks: (PtcFile | undefined)[],
  transparentPen = false,
  showTransparent = false,
): PixelImage {
  const graphics = banks.map((bank) => (bank ? decodeChr(bank.data) : null));
  const values = decodeScr(file.data);
  const indices = new Uint8Array(SCR_PIXELS * SCR_PIXELS);
  const rgba = new Uint8ClampedArray(SCR_PIXELS * SCR_PIXELS * CHANNELS);
  for (let cellY = 0; cellY < SCR_TILES; cellY++) {
    for (let cellX = 0; cellX < SCR_TILES; cellX++) {
      const cell = scrTile(values[cellY * SCR_TILES + cellX]);
      const bank = graphics[scrBankOf(cell.character)];
      if (!bank) continue;
      const character = cell.character % SCR_BANK_TILES;
      for (let py = 0; py < TILE_SIZE; py++) {
        for (let px = 0; px < TILE_SIZE; px++) {
          const sourceX = cell.horizontalFlip ? TILE_SIZE - 1 - px : px;
          const sourceY = cell.verticalFlip ? TILE_SIZE - 1 - py : py;
          const index = bank[character * TILE_PIXELS + sourceY * TILE_SIZE + sourceX];
          if (transparentPen && index === 0) continue;
          const color = palette[(cell.palette * COLORS_PER_BANK + index) % PALETTE_SIZE];
          const pixel = (cellY * TILE_SIZE + py) * SCR_PIXELS + cellX * TILE_SIZE + px;
          const offset = pixel * CHANNELS;
          indices[pixel] = index;
          rgba[offset] = color.r;
          rgba[offset + 1] = color.g;
          rgba[offset + 2] = color.b;
          rgba[offset + 3] = OPAQUE;
        }
      }
    }
  }

  const shown = showTransparent && !transparentPen ? showTransparency(rgba, indices, SCR_PIXELS) : rgba;
  return { width: SCR_PIXELS, height: SCR_PIXELS, rgba: shown };
}

// The background and foreground layers as one map. The background is opaque, and the foreground is drawn
// over it wherever its pen 0 is not transparent.
export function scrLayersImage(
  background: PtcFile | null,
  foreground: PtcFile | null,
  palette: Rgb[],
  banks: (PtcFile | undefined)[],
  showTransparent = false,
): PixelImage {
  const base = background
    ? scrImage(background, palette, banks, false, showTransparent)
    : { width: SCR_PIXELS, height: SCR_PIXELS, rgba: new Uint8ClampedArray(SCR_PIXELS * SCR_PIXELS * CHANNELS) };
  if (!foreground) return base;
  const top = scrImage(foreground, palette, banks, true);
  const rgba = new Uint8ClampedArray(base.rgba);
  for (let i = 0; i < top.rgba.length; i += CHANNELS) {
    if (top.rgba[i + CHANNELS - 1] === 0) continue;
    rgba.set(top.rgba.subarray(i, i + CHANNELS), i);
  }
  return { ...base, rgba };
}
