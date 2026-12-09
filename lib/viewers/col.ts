export const PALETTE_SIZE = 256;
export const BYTES_PER_COLOR = 2;

export type Rgb = { r: number; g: number; b: number };

const BYTE_BITS = 8;
const RED_BITS = 5;
const GREEN_BITS = 6;
const BLUE_BITS = 5;
const GREEN_SHIFT = 5;
const GREEN_LOW_BIT_SHIFT = 15;
const BLUE_SHIFT = 10;
const HIGH_BYTE_SHIFT = 8;

// Widens a channel to 8 bits by repeating its top bits in the low bits (31 -> 255, 63 -> 255).
function expandChannel(value: number, bits: number) {
  return (value << (BYTE_BITS - bits)) | (value >> (2 * bits - BYTE_BITS));
}

export function decodeColor(low: number, high: number): Rgb {
  const value = low | (high << HIGH_BYTE_SHIFT);
  const red = value & ((1 << RED_BITS) - 1);
  const green = (((value >> GREEN_SHIFT) & ((1 << (GREEN_BITS - 1)) - 1)) << 1) | ((value >> GREEN_LOW_BIT_SHIFT) & 1);
  const blue = (value >> BLUE_SHIFT) & ((1 << BLUE_BITS) - 1);

  return {
    r: expandChannel(red, RED_BITS),
    g: expandChannel(green, GREEN_BITS),
    b: expandChannel(blue, BLUE_BITS),
  };
}

export function decodePalette(data: Uint8Array): Rgb[] {
  const colors: Rgb[] = [];
  for (let i = 0; i < PALETTE_SIZE; i++) {
    colors.push(decodeColor(data[i * BYTES_PER_COLOR], data[i * BYTES_PER_COLOR + 1]));
  }

  return colors;
}
