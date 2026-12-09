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
