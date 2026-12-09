import { isGlyphPlaceholder, PRG_CHARSET } from "@/lib/ptc/charset";
import { PRG_COUNT_OFFSET, PRG_TEXT_OFFSET } from "@/lib/ptc/file";

const LINE_BREAK = 0x0d;

// `glyph` is the PRG code to draw from FONT.PTC, or null for plain text.
export type PrgPiece = { text: string; glyph: number | null };

export function decodePrgLines(data: Uint8Array): PrgPiece[][] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = Math.min(view.getUint32(PRG_COUNT_OFFSET, true), data.length - PRG_TEXT_OFFSET);
  const lines: PrgPiece[][] = [[]];
  for (let i = 0; i < count; i++) {
    const code = data[PRG_TEXT_OFFSET + i];
    if (code === LINE_BREAK) {
      lines.push([]);
    } else {
      appendPiece(lines[lines.length - 1], code);
    }
  }

  return lines;
}

function appendPiece(line: PrgPiece[], code: number) {
  const text = PRG_CHARSET[code];
  const glyph = isGlyphPlaceholder(text) ? code : null;
  const last = line[line.length - 1];
  if (glyph === null && last && last.glyph === null) {
    last.text += text;
  } else {
    line.push({ text, glyph });
  }
}
