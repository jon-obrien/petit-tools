import { ptcTextOf } from "@/lib/ptc/charset";

export const MEM_MAX_CHARS = 256;
const CHARACTER_BYTES = 2;
const IDEOGRAPHIC_SPACE = 0x3000;
const FULL_WIDTH_FIRST = 0xff01;
const FULL_WIDTH_LAST = 0xff5e;
const FULL_WIDTH_OFFSET = 0xfee0;
const ASCII_SPACE = 0x20;
const ASCII_FIRST = 0x21;
const ASCII_LAST = 0x7e;
const LENGTH_BYTES = 4;

function fromFullWidth(code: number) {
  if (code === IDEOGRAPHIC_SPACE) return " ";
  if (code >= FULL_WIDTH_FIRST && code <= FULL_WIDTH_LAST) return String.fromCharCode(code - FULL_WIDTH_OFFSET);

  return String.fromCharCode(code);
}

function toFullWidth(code: number) {
  if (code === ASCII_SPACE) return IDEOGRAPHIC_SPACE;
  if (code >= ASCII_FIRST && code <= ASCII_LAST) return code + FULL_WIDTH_OFFSET;

  return code;
}

// The data section is a UCS-2 string followed by its length in characters.
export function decodeMem(data: Uint8Array): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const lengthOffset = MEM_MAX_CHARS * CHARACTER_BYTES;
  const length = Math.min(view.getUint32(lengthOffset, true), MEM_MAX_CHARS);
  let text = "";
  for (let i = 0; i < length; i++) {
    text += fromFullWidth(view.getUint16(i * CHARACTER_BYTES, true));
  }

  return ptcTextOf(text);
}

// The inverse of decodeMem. Characters the PTC character set can't show are dropped, and text beyond
// MEM_MAX_CHARS is cut off.
export function encodeMem(input: string): Uint8Array {
  const text = ptcTextOf(input);
  const length = Math.min(text.length, MEM_MAX_CHARS);
  const data = new Uint8Array(MEM_MAX_CHARS * CHARACTER_BYTES + LENGTH_BYTES);
  const view = new DataView(data.buffer);
  for (let i = 0; i < length; i++) {
    view.setUint16(i * CHARACTER_BYTES, toFullWidth(text.charCodeAt(i)), true);
  }
  view.setUint32(MEM_MAX_CHARS * CHARACTER_BYTES, length, true);

  return data;
}
