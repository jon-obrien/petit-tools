"use client";

import { useMemo } from "react";
import type { PtcFile } from "@/lib/ptc/file";
import { CHR_TILE_COUNT, TILE_PIXELS, TILE_SIZE, decodeChr } from "@/lib/viewers/chr";
import { prgLineRuns, type PrgTokenKind } from "@/lib/viewers/prg-highlight";
import { decodePrgLines } from "@/lib/viewers/prg";

const KIND_CLASS: Record<PrgTokenKind, string | undefined> = {
  plain: undefined,
  keyword: "font-semibold text-sky-700 dark:text-sky-400",
  string: "text-emerald-700 dark:text-emerald-400",
  comment: "italic text-muted-foreground",
  label: "text-amber-700 dark:text-amber-400",
  number: "text-violet-700 dark:text-violet-400",
  variable: undefined,
};

export function PrgViewer({ file, font }: { file: PtcFile; font: PtcFile | null }) {
  const lines = useMemo(() => decodePrgLines(file.data), [file]);
  const glyphPaths = useMemo(() => (font ? glyphPathsFor(font) : null), [font]);

  return (
    <div className="min-h-0 flex-1 overflow-auto border pr-3 font-mono text-sm">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, index) => (
            <tr key={index}>
              <td className="w-12 select-none border-r px-2 text-right text-muted-foreground">{index + 1}</td>
              <td className="whitespace-pre px-3">
                {line.length === 0
                  ? " "
                  : prgLineRuns(line).map((run, i) => (
                      <span key={i} className={KIND_CLASS[run.kind]}>
                        {run.glyph !== null && glyphPaths ? (
                          <Glyph text={run.text} path={glyphPaths[run.glyph]} />
                        ) : (
                          run.text
                        )}
                      </span>
                    ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The placeholder text stays in the page for copy and find. It's clipped to one
// character cell, and the font glyph is drawn over it.
function Glyph({ text, path }: { text: string; path: string }) {
  return (
    <span className="relative inline-block h-[1em] w-[1ch] overflow-hidden align-[-0.2em]">
      <span className="text-transparent">{text}</span>
      <svg
        viewBox={`0 0 ${TILE_SIZE} ${TILE_SIZE}`}
        aria-hidden
        shapeRendering="crispEdges"
        className="absolute inset-0 m-auto size-[0.8em]"
      >
        <path d={path} fill="currentColor" />
      </svg>
    </span>
  );
}

// One SVG path per FONT.PTC tile: each lit pixel becomes a unit square.
function glyphPathsFor(font: PtcFile): string[] {
  const pixels = decodeChr(font.data);
  return Array.from({ length: CHR_TILE_COUNT }, (_, tile) => {
    let path = "";
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        if (pixels[tile * TILE_PIXELS + y * TILE_SIZE + x]) path += `M${x} ${y}h1v1h-1z`;
      }
    }
    return path;
  });
}
