const MAX_CHARACTERS = 256;
const CHARACTER_BYTES = 2;
const IDEOGRAPHIC_SPACE = 0x3000;
const FULL_WIDTH_FIRST = 0xff01;
const FULL_WIDTH_LAST = 0xff5e;
const FULL_WIDTH_OFFSET = 0xfee0;

function fromFullWidth(code: number) {
  if (code === IDEOGRAPHIC_SPACE) return " ";
  if (code >= FULL_WIDTH_FIRST && code <= FULL_WIDTH_LAST) return String.fromCharCode(code - FULL_WIDTH_OFFSET);

  return String.fromCharCode(code);
}

// The data section is a UCS-2 string followed by its length in characters.
export function decodeMem(data: Uint8Array): string {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const lengthOffset = MAX_CHARACTERS * CHARACTER_BYTES;
  const length = Math.min(view.getUint32(lengthOffset, true), MAX_CHARACTERS);
  let text = "";
  for (let i = 0; i < length; i++) {
    text += fromFullWidth(view.getUint16(i * CHARACTER_BYTES, true));
  }

  return text;
}
