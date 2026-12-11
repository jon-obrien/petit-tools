import { PRG_CHARSET } from "@/lib/ptc/charset";
import { PRG_COUNT_OFFSET, PRG_MAX_CHARS, PRG_TEXT_OFFSET, alignedProgramLength } from "@/lib/ptc/file";

const LINE_BREAK = 0x0d;
// Code 0x00 draws as an empty tile and has no key, so the editor never adds it. Blanks are spaces (0x20).
const BLANK_CODE = 0x00;
// Copied codes read as ⟦XX⟧. These brackets are outside the PRG character set.
const CODE_MARK_OPEN = "⟦";
const CODE_MARK_CLOSE = "⟧";
const CODE_MARK_LENGTH = 4;
// The editor limits from the Petit Computer manual. A line's break counts as its last character on
// the device, so a line holds 99 visible characters.
export const PRG_MAX_LINE_CHARS = 99;
export const PRG_MAX_LINES = 9999;
const ASCII_FIRST = 0x20;
const ASCII_LAST = 0x7e;
const BACKSLASH_CODE = 0x5c;
// Each PRG code is one character in the editor. Codes with no keyboard key use this range, so each one stays a single character.
const SPECIAL_BASE = 0xe000;
const CODE_COUNT = 256;

// Lookup from typed text to PRG code, for characters the PRG character set can show.
const CODE_BY_TEXT = new Map<string, number>();
PRG_CHARSET.forEach((text, code) => {
  if (text.length === 1 && !CODE_BY_TEXT.has(text)) CODE_BY_TEXT.set(text, code);
});

// Codes that have no key on the keyboard. The on-screen keyboard offers these.
export const PRG_SPECIAL_CODES = Array.from({ length: CODE_COUNT }, (_, code) => code).filter(
  (code) => code !== LINE_BREAK && code !== BLANK_CODE && docCharOf(code) !== String.fromCharCode(code),
);

function docCharOf(code: number) {
  if (code === LINE_BREAK) return "\n";
  if (code >= ASCII_FIRST && code <= ASCII_LAST && code !== BACKSLASH_CODE) return String.fromCharCode(code);
  return String.fromCharCode(SPECIAL_BASE + code);
}

export function docCharForCode(code: number) {
  return docCharOf(code);
}

export function codeForDocChar(char: string): number | null {
  if (char === "\n") return LINE_BREAK;
  const point = char.codePointAt(0) ?? -1;
  if (point >= SPECIAL_BASE && point < SPECIAL_BASE + CODE_COUNT) return point - SPECIAL_BASE;
  if (point >= ASCII_FIRST && point <= ASCII_LAST && point !== BACKSLASH_CODE) return point;
  return null;
}

// The editor document for a program's text, one character per PRG code. The break that saving adds
// after the last line is left out, so the last line isn't followed by an empty line.
export function prgDocFromData(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const count = Math.min(view.getUint32(PRG_COUNT_OFFSET, true), data.length - PRG_TEXT_OFFSET);
  let text = "";
  for (let i = 0; i < count; i++) {
    const code = data[PRG_TEXT_OFFSET + i];
    text += code === BLANK_CODE ? " " : docCharOf(code);
  }
  return text.endsWith("\n") ? text.slice(0, -1) : text;
}

// Maps typed or pasted text to characters the editor can hold. Text the PRG character set
// can't show is left out. Returns the text to insert, trimmed to fit the room left.
export function prgInsertText(text: string, room: number) {
  const chars = Array.from(text);
  let result = "";
  for (let i = 0; i < chars.length; i++) {
    if (result.length >= room) break;
    const marked = codeMarkAt(chars, i);
    if (marked) {
      if (marked.code !== BLANK_CODE) result += docCharOf(marked.code);
      i += marked.length - 1;
      continue;
    }
    const char = chars[i];
    const direct = codeForDocChar(char);
    if (direct === BLANK_CODE) continue;
    if (direct !== null) {
      result += docCharOf(direct);
      continue;
    }
    const code = CODE_BY_TEXT.get(char);
    if (code !== undefined) result += docCharOf(code);
  }
  return result;
}

// A code written as ⟦XX⟧ (two hex digits). Those brackets aren't in the PRG character set, so text
// like {XX} that a program actually prints is never read as a code.
function codeMarkAt(chars: string[], index: number) {
  if (chars[index] !== CODE_MARK_OPEN || chars[index + CODE_MARK_LENGTH - 1] !== CODE_MARK_CLOSE) return null;
  const hex = chars.slice(index + 1, index + CODE_MARK_LENGTH - 1).join("");
  if (!/^[0-9a-fA-F]{2}$/.test(hex)) return null;
  return { code: parseInt(hex, 16), length: CODE_MARK_LENGTH };
}

export function prgCodeMark(code: number) {
  return `${CODE_MARK_OPEN}${code.toString(16).toUpperCase().padStart(2, "0")}${CODE_MARK_CLOSE}`;
}

// The PRG bytes for an editor document, one byte per character.
export function prgCodesFromDoc(doc: string) {
  const codes = new Uint8Array(doc.length);
  for (let i = 0; i < doc.length; i++) codes[i] = codeForDocChar(doc.charAt(i)) ?? 0;
  return codes;
}

export function isSpecialDocChar(char: string) {
  const point = char.codePointAt(0) ?? -1;
  return point >= SPECIAL_BASE && point < SPECIAL_BASE + CODE_COUNT;
}

// The text as it reads in the PRG character set. Used for highlighting and display.
export function prgDisplayOf(char: string) {
  const code = codeForDocChar(char);
  return code === null ? char : PRG_CHARSET[code];
}

// Copied text shows each code as its PRG character when it has one (such as ★), otherwise as ⟦XX⟧.
// Pasting reads ⟦XX⟧ back as the same code.
export function prgDisplayText(text: string) {
  return Array.from(text, (char) => {
    if (char === "\n") return char;
    const code = codeForDocChar(char);
    if (code === null) return char;
    const shown = PRG_CHARSET[code];
    return shown.length === 1 ? shown : prgCodeMark(code);
  }).join("");
}

// Saved programs end with a line break, as PTC Utilities saves them. The device doesn't show the last
// character of a program, so this keeps the last line of code visible. Skipped when it would pass a limit.
export function withTrailingLineBreak(doc: string) {
  if (doc.length + 1 > PRG_MAX_CHARS) return doc;
  if (doc.split("\n").length + 1 > PRG_MAX_LINES) return doc;
  return `${doc}\n`;
}

function withoutTrailingZeros(bytes: Uint8Array) {
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  return bytes.subarray(0, end);
}

// Writes the new text and its count. Data after the old text is kept, except zero padding, which is
// rewritten so the program is padded to the same length PTC Utilities uses.
export function prgDataFromDoc(data: Uint8Array, doc: string) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const oldCount = Math.min(view.getUint32(PRG_COUNT_OFFSET, true), data.length - PRG_TEXT_OFFSET);
  const codes = prgCodesFromDoc(doc);
  const tail = withoutTrailingZeros(data.subarray(PRG_TEXT_OFFSET + oldCount));
  const next = new Uint8Array(alignedProgramLength(codes.length + tail.length));
  next.set(data.subarray(0, PRG_TEXT_OFFSET));
  next.set(codes, PRG_TEXT_OFFSET);
  next.set(tail, PRG_TEXT_OFFSET + codes.length);
  new DataView(next.buffer).setUint32(PRG_COUNT_OFFSET, codes.length, true);
  return next;
}
