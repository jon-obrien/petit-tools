"use client";

import { useMemo, useState } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import {
  DEFAULT_REGION_SIZE,
  TileWorkspace,
  TransparencyButton,
  selectedPixelRows,
  type PixelPosition,
} from "@/components/tile-workspace";
import { PaletteRows, COLORS_PER_ROW } from "@/components/palette-rows";
import { SourceSelect } from "@/components/viewers/source-select";
import { ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { clampRegionTile, regionIndices, sheetPixelOf } from "@/lib/editor/chr-pixels";
import { CHR_TILE_COUNT, TILE_SIZE } from "@/lib/viewers/chr";
import { hex } from "@/lib/viewers/format";
import { decodePalette } from "@/lib/viewers/col";
import { CHR_TILES_PER_ROW, chrImage } from "@/lib/viewers/images";
import { indexedToRgba, showTransparency } from "@/lib/viewers/render";
import type { PtcFile } from "@/lib/ptc/file";
import type { FileSource } from "@/lib/system/use-system";

export function ChrViewer({ file, palettes }: { file: PtcFile; palettes: FileSource[] }) {
  const [paletteKey, setPaletteKey] = useState(palettes[0]?.key ?? "");
  const [regionSize, setRegionSize] = useState(DEFAULT_REGION_SIZE);
  const [first, setFirst] = useState(0);
  const [pixel, setPixel] = useState<PixelPosition | null>(null);
  const [showTransparent, setShowTransparent] = useState(true);
  const [paletteRow, setPaletteRow] = useState(0);
  const paletteOffset = paletteRow * COLORS_PER_ROW;
  const source = palettes.find((candidate) => candidate.key === paletteKey) ?? palettes[0];
  const palette = useMemo(() => (source ? decodePalette(source.file.data) : null), [source]);
  const sheet = useMemo(
    () => (palette ? chrImage(file, palette, showTransparent, paletteOffset) : null),
    [file, palette, showTransparent, paletteOffset],
  );
  const regionImage = useMemo(() => {
    if (!palette) return null;
    const span = regionSize * TILE_SIZE;
    const indices = regionIndices(file.data, first, regionSize);
    const rgba = indexedToRgba(indices, palette, paletteOffset);
    return {
      width: span,
      height: span,
      rgba: showTransparent ? showTransparency(rgba, indices, span) : rgba,
    };
  }, [file, first, regionSize, palette, showTransparent, paletteOffset]);

  if (!sheet || !regionImage || !source || !palette) {
    return <p className="text-sm text-muted-foreground">Loading palette…</p>;
  }

  const column = first % CHR_TILES_PER_ROW;
  const row = Math.floor(first / CHR_TILES_PER_ROW);
  const bytesPerTile = file.data.length / CHR_TILE_COUNT;
  const details: DetailRow[] = [
    ["Tile", first],
    ["Hex", hex(first, 2)],
    ["Row, column", `${row}, ${column}`],
    ["Offset", hex(first * bytesPerTile, 4)],
  ];

  function chooseSize(size: number) {
    setRegionSize(size);
    setFirst((current) => clampRegionTile(current, size));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewerToolbar>
        <div className="flex max-w-2xl flex-wrap gap-4">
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
      </ViewerToolbar>
      <TileWorkspace
        sheet={sheet}
        first={first}
        regionSize={regionSize}
        regionImage={regionImage}
        highlightPixel={pixel}
        pixelRows={selectedPixelRows({ data: file.data, pixel, palette, paletteLabel: source.label, paletteRow })}
        onSelectTileAction={setFirst}
        onRegionSizeAction={chooseSize}
        onRegionClickAction={(x, y) => setPixel(sheetPixelOf(first, x, y))}
        sheetInfo={<DetailList rows={details} className="w-64" />}
        info={<PaletteRows palette={palette} selectedRow={paletteRow} onSelectRowAction={setPaletteRow} />}
      />
    </div>
  );
}
