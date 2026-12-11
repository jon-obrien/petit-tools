"use client";

import type { ReactNode } from "react";
import { PixelCanvas } from "@/components/pixel-canvas";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SplitView } from "@/components/split-view";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { clampRegionTile, pixelValue, regionPixelOf } from "@/lib/editor/chr-pixels";
import type { Rgb } from "@/lib/viewers/col";
import { TILE_SIZE } from "@/lib/viewers/chr";
import { CHR_TILES_PER_ROW, type PixelImage } from "@/lib/viewers/images";
import { COLORS_PER_ROW } from "@/components/palette-rows";
import { cn } from "@/lib/utils";
import { Grid2x2 } from "lucide-react";

// A pixel on the whole sheet, 128 pixels wide.
export type PixelPosition = { x: number; y: number };

const EMPTY_VALUE = "–";

export const REGION_SIZES = [1, 2, 3, 4];
export const DEFAULT_REGION_SIZE = 1;
const SHEET_VIEW_PIXELS = 256;
const MAIN_VIEW_PIXELS = 576;
// The main view is a multiple of this, so every region size (1 to 4 tiles) scales to fill it exactly.
// Otherwise a region is a few pixels off-centre, and it shifts when the size changes.
const MAIN_VIEW_STEP = 96;
const SIDE_GAP = 32;
// Below this width in the main view, the sheet preview stacks under the region instead of sitting beside it,
// so the two never overlap.
const STACK_BELOW_WIDTH = MAIN_VIEW_PIXELS + SHEET_VIEW_PIXELS + SIDE_GAP;

// Details of one pixel on the sheet: where it is, which palette colour it uses, and whether it is transparent.
// With no pixel selected the same rows show dashes, so the panel keeps its height.
export function selectedPixelRows({
  data,
  pixel,
  palette,
  paletteLabel,
  paletteRow,
}: {
  data: Uint8Array;
  pixel: PixelPosition | null;
  palette: Rgb[];
  paletteLabel: string;
  paletteRow: number;
}): DetailRow[] {
  if (!pixel) {
    return [
      ["Pixel", EMPTY_VALUE],
      ["Tile", EMPTY_VALUE],
      ["In tile", EMPTY_VALUE],
      ["Palette", paletteLabel],
      ["Palette row", paletteRow],
      ["Colour in row", EMPTY_VALUE],
      ["Palette colour", EMPTY_VALUE],
      ["RGB", EMPTY_VALUE],
      ["Hex", EMPTY_VALUE],
      ["Transparent", EMPTY_VALUE],
    ];
  }
  const tile = Math.floor(pixel.y / TILE_SIZE) * CHR_TILES_PER_ROW + Math.floor(pixel.x / TILE_SIZE);
  const x = pixel.x % TILE_SIZE;
  const y = pixel.y % TILE_SIZE;
  const value = pixelValue(data, tile, x, y);
  const index = paletteRow * COLORS_PER_ROW + value;
  const { r, g, b } = palette[index];
  return [
    ["Pixel", `${pixel.x}, ${pixel.y}`],
    ["Tile", tile],
    ["In tile", `${x}, ${y}`],
    ["Palette", paletteLabel],
    ["Palette row", paletteRow],
    ["Colour in row", value],
    ["Palette colour", index],
    ["RGB", `${r}, ${g}, ${b}`],
    ["Hex", "#" + [r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")],
    ["Transparent", value === 0 ? "Yes" : "No"],
  ];
}

// Shows palette colour 0 as a checkerboard. Pressed when the grid is on. Its label row matches the
// palette dropdown's, so the two line up.
export function TransparencyButton({ pressed, onToggleAction }: { pressed: boolean; onToggleAction: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>Display</Label>
      <Button variant={pressed ? "default" : "outline"} aria-pressed={pressed} onClick={onToggleAction}>
        <Grid2x2 className="size-4" />
        Grid
      </Button>
    </div>
  );
}

// The largest whole-number scale at which `pixels` fit in `maxPixels`, never below 1.
function fitScale(pixels: number, maxPixels: number) {
  return Math.max(1, Math.floor(maxPixels / pixels));
}

type TileWorkspaceProps = {
  sheet: PixelImage;
  first: number;
  regionSize: number;
  regionImage: PixelImage;
  onSelectTileAction: (first: number) => void;
  onRegionSizeAction: (size: number) => void;
  highlightPixel: PixelPosition | null;
  pixelRows: DetailRow[];
  onRegionClickAction?: (x: number, y: number) => void;
  onRegionPressAction?: (x: number, y: number) => void;
  onRegionDragAction?: (x: number, y: number) => void;
  onRegionReleaseAction?: () => void;
  info: ReactNode;
  sheetInfo?: ReactNode;
};

// The selected region in the main view, with the tile sheet in its lower-left corner. The info panel and
// the pixel details sit in the options panel. The CHR viewer and editor both use it.
export function TileWorkspace({ info, pixelRows, ...main }: TileWorkspaceProps) {
  return (
    <SplitView
      main={(width) => <TileMain {...main} width={width} />}
      side={
        <>
          {info}
          <DetailList rows={pixelRows} className="w-full" />
        </>
      }
    />
  );
}

function TileMain({
  sheet,
  first,
  regionSize,
  regionImage,
  onSelectTileAction,
  onRegionSizeAction,
  highlightPixel,
  onRegionClickAction,
  onRegionPressAction,
  onRegionDragAction,
  onRegionReleaseAction,
  sheetInfo,
  width,
}: Omit<TileWorkspaceProps, "info" | "pixelRows"> & { width: number }) {
  const stacked = width > 0 && width < STACK_BELOW_WIDTH;
  const limit = (max: number) => Math.min(max, width || max);
  const mainSide = Math.max(
    MAIN_VIEW_STEP,
    Math.floor(Math.min(MAIN_VIEW_PIXELS, width || MAIN_VIEW_PIXELS) / MAIN_VIEW_STEP) * MAIN_VIEW_STEP,
  );
  const column = first % CHR_TILES_PER_ROW;
  const row = Math.floor(first / CHR_TILES_PER_ROW);
  const span = regionSize * TILE_SIZE;
  const regionPixel = highlightPixel && regionPixelOf(first, regionSize, highlightPixel.x, highlightPixel.y);
  const regionHighlight = regionPixel ? { x: regionPixel.x, y: regionPixel.y, width: 1, height: 1 } : undefined;

  function selectAt(x: number, y: number) {
    const tile = Math.floor(y / TILE_SIZE) * CHR_TILES_PER_ROW + Math.floor(x / TILE_SIZE);
    onSelectTileAction(clampRegionTile(tile, regionSize));
  }

  return (
    <div
      className={cn("m-auto shrink-0", stacked ? "flex flex-col items-center gap-6" : "relative pb-32")}
      style={stacked ? undefined : { width: width || undefined }}
    >
      <div className={cn("flex flex-col gap-4", stacked ? "items-center" : "absolute bottom-0 left-0")}>
        <PixelCanvas
          {...sheet}
          scale={fitScale(sheet.width, limit(SHEET_VIEW_PIXELS))}
          highlight={{ x: column * TILE_SIZE, y: row * TILE_SIZE, width: span, height: span }}
          onPixelClickAction={selectAt}
        />
        <div role="group" aria-label="Selection size" className="flex gap-1">
          {REGION_SIZES.map((size) => (
            <Button
              key={size}
              variant={size === regionSize ? "default" : "outline"}
              size="sm"
              aria-pressed={size === regionSize}
              title={`${size} × ${size} tiles`}
              onClick={() => onRegionSizeAction(size)}
            >
              {size}×{size}
            </Button>
          ))}
        </div>
        {sheetInfo}
      </div>
      <div
        className={cn("flex shrink-0 touch-none items-center justify-center overflow-hidden", !stacked && "mx-auto")}
        style={{ width: mainSide, height: mainSide }}
      >
        <PixelCanvas
          {...regionImage}
          scale={fitScale(span, mainSide)}
          highlight={regionHighlight}
          onPixelClickAction={onRegionClickAction}
          onPixelPressAction={onRegionPressAction}
          onPixelDragAction={onRegionDragAction}
          onPixelReleaseAction={onRegionReleaseAction}
        />
      </div>
    </div>
  );
}
