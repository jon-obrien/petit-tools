"use client";

import { cn } from "@/lib/utils";
import { GLYPH_VIEWBOX } from "@/lib/viewers/glyphs";

// The placeholder text stays in the page for copy and find. It's clipped to one
// character cell, and the font glyph is drawn over it.
export function Glyph({ text, path, className }: { text: string; path: string; className?: string }) {
  return (
    <span className={cn("relative inline-block h-[1em] w-[1ch] overflow-hidden align-[-0.2em]", className)}>
      <span className="text-transparent">{text}</span>
      <svg
        viewBox={GLYPH_VIEWBOX}
        aria-hidden
        shapeRendering="crispEdges"
        className="absolute inset-0 m-auto size-[1ch]"
      >
        <path d={path} fill="currentColor" />
      </svg>
    </span>
  );
}
