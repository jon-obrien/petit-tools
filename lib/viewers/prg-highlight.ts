import type { PrgPiece } from "@/lib/viewers/prg";
import { GUIDE_ENTRIES } from "@/lib/reference/guide";

export type PrgTokenKind = "plain" | "keyword" | "string" | "comment" | "label" | "number" | "variable";
export type PrgToken = { text: string; kind: PrgTokenKind };

const KEYWORDS = new Set(GUIDE_ENTRIES.flatMap((entry) => entry.ids));
const PRINT_SHORTHAND = "?";
const COMMENT_REM = "REM";
const STRING_MARK = '"';
const COMMENT_MARK = "'";

const PLACEHOLDER = /^\{[0-9A-F]{2}\}/;
const LABEL = /^@[A-Z0-9_]+/i;
const HEX_OR_BINARY = /^&[HB][0-9A-F]+/i;
const NUMBER = /^(\d+\.?\d*|\.\d+)/;
const WORD = /^[A-Z_][A-Z0-9_]*\$?/i;

// Splits one line of PRG text into coloured pieces. Adjacent pieces of the same kind are merged.
export function highlightPrgLine(line: string): PrgToken[] {
  const tokens: PrgToken[] = [];
  let index = 0;
  while (index < line.length) {
    const [kind, length] = classify(line.slice(index));
    const text = line.slice(index, index + length);
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) {
      last.text += text;
    } else {
      tokens.push({ text, kind });
    }
    index += length;
  }
  return tokens;
}

export type PrgRun = { text: string; kind: PrgTokenKind; glyph: number | null };

// Keeps the glyph pieces from prg.ts whole, and gives each one the colour of its position in the text.
export function prgLineRuns(line: PrgPiece[]): PrgRun[] {
  const kinds = charKinds(line.map((piece) => piece.text).join(""));
  const runs: PrgRun[] = [];
  let offset = 0;
  for (const piece of line) {
    if (piece.glyph !== null) {
      runs.push({ text: piece.text, kind: kinds[offset], glyph: piece.glyph });
      offset += piece.text.length;
      continue;
    }
    for (let i = 0; i < piece.text.length; i++) {
      const kind = kinds[offset + i];
      const last = runs[runs.length - 1];
      if (last && last.glyph === null && last.kind === kind) {
        last.text += piece.text[i];
      } else {
        runs.push({ text: piece.text[i], kind, glyph: null });
      }
    }
    offset += piece.text.length;
  }
  return runs;
}

function charKinds(text: string): PrgTokenKind[] {
  return highlightPrgLine(text).flatMap((token) => Array<PrgTokenKind>(token.text.length).fill(token.kind));
}

function classify(rest: string): [PrgTokenKind, number] {
  if (rest[0] === STRING_MARK) {
    const close = rest.indexOf(STRING_MARK, 1);
    return ["string", close < 0 ? rest.length : close + 1];
  }
  if (rest[0] === COMMENT_MARK) return ["comment", rest.length];

  const placeholder = PLACEHOLDER.exec(rest);
  if (placeholder) return ["plain", placeholder[0].length];

  const label = LABEL.exec(rest);
  if (label) return ["label", label[0].length];

  const hex = HEX_OR_BINARY.exec(rest);
  if (hex) return ["number", hex[0].length];

  const number = NUMBER.exec(rest);
  if (number) return ["number", number[0].length];

  const word = WORD.exec(rest);
  if (word) {
    const upper = word[0].toUpperCase();
    if (upper === COMMENT_REM) return ["comment", rest.length];
    if (KEYWORDS.has(upper)) return ["keyword", word[0].length];
    return ["variable", word[0].length];
  }

  if (rest[0] === PRINT_SHORTHAND) return ["keyword", 1];
  return ["plain", 1];
}
