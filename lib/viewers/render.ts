import { PALETTE_SIZE, type Rgb } from "@/lib/viewers/col";

const CHANNELS = 4;
const OPAQUE = 255;

export function indexedToRgba(indices: Uint8Array, palette: Rgb[], paletteOffset = 0): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(indices.length * CHANNELS);
  for (let i = 0; i < indices.length; i++) {
    const color = palette[(paletteOffset + indices[i]) % PALETTE_SIZE];
    rgba[i * CHANNELS] = color.r;
    rgba[i * CHANNELS + 1] = color.g;
    rgba[i * CHANNELS + 2] = color.b;
    rgba[i * CHANNELS + 3] = OPAQUE;
  }

  return rgba;
}

const TRANSPARENT_INDEX = 0;
const CHECKER_CELL = 4;
const CHECKER_LIGHT = 204;
const CHECKER_DARK = 136;

// Draws palette index 0 (transparent) as a grey checkerboard, so it can't be mistaken for black.
export function showTransparency(rgba: Uint8ClampedArray, indices: Uint8Array, width: number): Uint8ClampedArray {
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] !== TRANSPARENT_INDEX) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    const shade = (Math.floor(x / CHECKER_CELL) + Math.floor(y / CHECKER_CELL)) % 2 ? CHECKER_DARK : CHECKER_LIGHT;
    rgba.set([shade, shade, shade, OPAQUE], i * CHANNELS);
  }

  return rgba;
}
