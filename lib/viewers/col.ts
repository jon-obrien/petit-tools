export const PALETTE_SIZE = 256;
export const BYTES_PER_COLOR = 2;

export type Rgb = { r: number; g: number; b: number };
// A colour as the device stores it: red and blue use 5 bits, green uses 6.
export type ColorChannels = { red: number; green: number; blue: number };

const BYTE_BITS = 8;
const BYTE_MASK = 0xff;
const RED_BITS = 5;
const GREEN_BITS = 6;
const BLUE_BITS = 5;
export const CHANNEL_BITS = { red: RED_BITS, green: GREEN_BITS, blue: BLUE_BITS };
const RED_MAX = (1 << RED_BITS) - 1;
const BLUE_MAX = (1 << BLUE_BITS) - 1;
const GREEN_HIGH_MASK = (1 << (GREEN_BITS - 1)) - 1;
const GREEN_SHIFT = 5;
const GREEN_LOW_BIT_SHIFT = 15;
const BLUE_SHIFT = 10;
const HIGH_BYTE_SHIFT = 8;

// Widens a channel to 8 bits by repeating its top bits in the low bits (31 -> 255, 63 -> 255).
function expandChannel(value: number, bits: number) {
  return (value << (BYTE_BITS - bits)) | (value >> (2 * bits - BYTE_BITS));
}

export function colorChannels(low: number, high: number): ColorChannels {
  const value = low | (high << HIGH_BYTE_SHIFT);
  return {
    red: value & RED_MAX,
    green: (((value >> GREEN_SHIFT) & GREEN_HIGH_MASK) << 1) | ((value >> GREEN_LOW_BIT_SHIFT) & 1),
    blue: (value >> BLUE_SHIFT) & BLUE_MAX,
  };
}

// The exact inverse of colorChannels, so an unedited colour is written back unchanged.
export function encodeColorChannels({ red, green, blue }: ColorChannels): [number, number] {
  const value =
    red |
    (((green >> 1) & GREEN_HIGH_MASK) << GREEN_SHIFT) |
    (blue << BLUE_SHIFT) |
    ((green & 1) << GREEN_LOW_BIT_SHIFT);
  return [value & BYTE_MASK, value >> HIGH_BYTE_SHIFT];
}

// Turns a 0-255 channel value into the nearest level the device can store.
export function channelLevel(value: number, bits: number) {
  const max = (1 << bits) - 1;
  const clamped = Math.min(255, Math.max(0, value));
  return Math.round((clamped * max) / 255);
}

export function expandColor({ red, green, blue }: ColorChannels): Rgb {
  return {
    r: expandChannel(red, RED_BITS),
    g: expandChannel(green, GREEN_BITS),
    b: expandChannel(blue, BLUE_BITS),
  };
}

export function decodeColor(low: number, high: number): Rgb {
  return expandColor(colorChannels(low, high));
}

export function colorChannelsAt(data: Uint8Array, index: number): ColorChannels {
  return colorChannels(data[index * BYTES_PER_COLOR], data[index * BYTES_PER_COLOR + 1]);
}

// Returns a copy of the palette data with one colour changed.
export function withColor(data: Uint8Array, index: number, channels: ColorChannels): Uint8Array {
  const next = data.slice();
  const [low, high] = encodeColorChannels(channels);
  next[index * BYTES_PER_COLOR] = low;
  next[index * BYTES_PER_COLOR + 1] = high;
  return next;
}

export function decodePalette(data: Uint8Array): Rgb[] {
  const colors: Rgb[] = [];
  for (let i = 0; i < PALETTE_SIZE; i++) {
    colors.push(decodeColor(data[i * BYTES_PER_COLOR], data[i * BYTES_PER_COLOR + 1]));
  }

  return colors;
}
