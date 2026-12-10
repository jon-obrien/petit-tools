import { CHR_TILE_COUNT, TILE_PIXELS, TILE_SIZE, decodeChr } from "@/lib/viewers/chr";
import type { PtcFile } from "@/lib/ptc/file";

// One SVG path per FONT.PTC tile: each lit pixel becomes a unit square.
export function glyphPathsFor(font: PtcFile): string[] {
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

export const GLYPH_VIEWBOX = `0 0 ${TILE_SIZE} ${TILE_SIZE}`;

export function glyphSvgMarkup(path: string) {
  return `<svg viewBox="${GLYPH_VIEWBOX}" aria-hidden="true" shape-rendering="crispEdges" class="size-full"><path d="${path}" fill="currentColor"/></svg>`;
}
