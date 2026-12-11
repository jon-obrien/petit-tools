"use client";

import { useMemo, useState } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { ERASE_PEN, PaintToolButtons, PenGrid, type PaintTool } from "@/components/editor/paint-tools";
import { usePaintHistory } from "@/components/editor/use-paint-history";
import { PaletteRows, COLORS_PER_ROW } from "@/components/palette-rows";
import {
  DEFAULT_REGION_SIZE,
  TileWorkspace,
  TransparencyButton,
  selectedPixelRows,
  type PixelPosition,
} from "@/components/tile-workspace";
import { SourceSelect } from "@/components/viewers/source-select";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import {
  clampRegionTile,
  paintRegionPixel,
  regionIndices,
  regionPixelValue,
  sheetPixelOf,
} from "@/lib/editor/chr-pixels";
import type { PtcFile } from "@/lib/ptc/file";
import { decodePalette } from "@/lib/viewers/col";
import { CHR_TILE_COUNT, TILE_SIZE } from "@/lib/viewers/chr";
import { hex } from "@/lib/viewers/format";
import { CHR_TILES_PER_ROW, chrImage } from "@/lib/viewers/images";
import { indexedToRgba, showTransparency } from "@/lib/viewers/render";
import type { FileSource } from "@/lib/system/use-system";

const PEN_COUNT = 16;
const HEX_DIGITS = 2;
const OFFSET_DIGITS = 4;

// Edits the tile graphics (CHR). The sheet picks the top-left tile of a region, and the main view
// paints the whole region with the selected pen. A drag is one edit, so undo removes a whole stroke.
export function ChrEditor({
  file,
  palettes,
  onSaveAction,
}: {
  file: PtcFile;
  palettes: FileSource[];
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const painting = usePaintHistory(file.data, onSaveAction);
  const { data } = painting;
  const [paletteKey, setPaletteKey] = useState(palettes[0]?.key ?? "");
  const [first, setFirst] = useState(0);
  const [regionSize, setRegionSize] = useState(DEFAULT_REGION_SIZE);
  const [pen, setPen] = useState(1);
  const [tool, setTool] = useState<PaintTool>("select");
  const [pixel, setPixel] = useState<PixelPosition | null>(null);
  const [showTransparent, setShowTransparent] = useState(true);
  const [paletteRow, setPaletteRow] = useState(0);
  const paletteOffset = paletteRow * COLORS_PER_ROW;

  const source = palettes.find((candidate) => candidate.key === paletteKey) ?? palettes[0];
  const palette = useMemo(() => (source ? decodePalette(source.file.data) : null), [source]);
  const sheet = useMemo(
    () => (palette ? chrImage({ ...file, data }, palette, showTransparent, paletteOffset) : null),
    [file, data, palette, showTransparent, paletteOffset],
  );
  const regionImage = useMemo(() => {
    if (!palette) return null;
    const span = regionSize * TILE_SIZE;
    const indices = regionIndices(data, first, regionSize);
    const rgba = indexedToRgba(indices, palette, paletteOffset);
    return { width: span, height: span, rgba: showTransparent ? showTransparency(rgba, indices, span) : rgba };
  }, [data, first, regionSize, palette, showTransparent, paletteOffset]);

  if (!palette || !sheet || !regionImage || !source) {
    return <p className="text-sm text-muted-foreground">Loading palette…</p>;
  }

  const column = first % CHR_TILES_PER_ROW;
  const row = Math.floor(first / CHR_TILES_PER_ROW);
  const bytesPerTile = file.data.length / CHR_TILE_COUNT;
  const details: DetailRow[] = [
    ["Tile", first],
    ["Hex", hex(first, HEX_DIGITS)],
    ["Row, column", `${row}, ${column}`],
    ["Offset", hex(first * bytesPerTile, OFFSET_DIGITS)],
  ];

  function paint(x: number, y: number) {
    if (tool === "pick" || tool === "select") return;
    painting.paint((base) => paintRegionPixel(base, first, x, y, tool === "eraser" ? ERASE_PEN : pen));
  }

  function pressAt(x: number, y: number) {
    if (tool === "select") {
      setPixel(sheetPixelOf(first, x, y));
      return;
    }
    if (tool === "pick") {
      setPen(regionPixelValue(data, first, x, y));
      setTool("pencil");
      return;
    }
    paint(x, y);
  }

  function chooseSize(size: number) {
    setRegionSize(size);
    setFirst((current) => clampRegionTile(current, size));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" onKeyDown={painting.onKeyDown}>
      <ViewerToolbar>
        <div className="flex max-w-2xl flex-col gap-2">
          <SourceSelect
            id="palette-source"
            swatches
            label="Palette"
            sources={palettes}
            value={source.key}
            onChangeAction={setPaletteKey}
          />
        </div>
        <TransparencyButton pressed={showTransparent} onToggleAction={() => setShowTransparent((on) => !on)} />
        <div className="flex items-center gap-2">
          <ViewerStatus>{painting.status}</ViewerStatus>
          <HistoryButtons
            canUndo={painting.canUndo}
            canRedo={painting.canRedo}
            onUndoAction={painting.undo}
            onRedoAction={painting.redo}
          />
        </div>
      </ViewerToolbar>
      <TileWorkspace
        sheet={sheet}
        first={first}
        regionSize={regionSize}
        regionImage={regionImage}
        highlightPixel={tool === "select" ? pixel : null}
        pixelRows={selectedPixelRows({ data, pixel, palette, paletteLabel: source.label, paletteRow })}
        onSelectTileAction={setFirst}
        onRegionSizeAction={chooseSize}
        onRegionPressAction={pressAt}
        onRegionDragAction={paint}
        onRegionReleaseAction={painting.finishStroke}
        sheetInfo={<DetailList rows={details} className="w-64" />}
        info={
          <>
            <PaletteRows palette={palette} selectedRow={paletteRow} onSelectRowAction={setPaletteRow} />
            <PaintToolButtons tool={tool} onChangeAction={setTool} />
            <PenGrid palette={palette} offset={paletteOffset} count={PEN_COUNT} pen={pen} onSelectAction={setPen} />
          </>
        }
      />
    </div>
  );
}
