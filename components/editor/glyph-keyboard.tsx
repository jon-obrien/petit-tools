"use client";

import { Glyph } from "@/components/viewers/glyph";
import { PRG_CHARSET, isGlyphPlaceholder } from "@/lib/ptc/charset";
import { PRG_SPECIAL_CODES } from "@/lib/editor/prg-text";

const CODE_HEX_DIGITS = 2;

// The PRG codes that have no key on a keyboard, shown with their glyphs so they can be inserted.
export function GlyphKeyboard({
  glyphPaths,
  onInsertAction,
}: {
  glyphPaths: string[] | null;
  onInsertAction: (code: number) => void;
}) {
  return (
    <div aria-label="Keyboard" className="max-h-56 overflow-y-auto border p-2 pr-3">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
        {PRG_SPECIAL_CODES.map((code) => {
          const text = PRG_CHARSET[code];
          const hex = code.toString(16).toUpperCase().padStart(CODE_HEX_DIGITS, "0");
          const path = glyphPaths && isGlyphPlaceholder(text) ? glyphPaths[code] : null;
          return (
            <button
              key={code}
              type="button"
              title={`${text} (${hex})`}
              aria-label={`Insert ${text}`}
              onClick={() => onInsertAction(code)}
              className="flex h-9 min-w-0 items-center justify-center overflow-hidden border font-mono text-sm hover:bg-accent"
            >
              {path !== null ? <Glyph text={text} path={path} /> : <span className="truncate">{text}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
