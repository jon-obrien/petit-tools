"use client";

import { useMemo, useState } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { ERASE_PEN, PaintToolButtons, PenGrid, type PaintTool } from "@/components/editor/paint-tools";
import { usePaintHistory } from "@/components/editor/use-paint-history";
import { SplitView } from "@/components/split-view";
import { PixelCanvas, type PixelRect } from "@/components/pixel-canvas";
import { PaletteRows, COLORS_PER_ROW } from "@/components/palette-rows";
import { TransparencyButton } from "@/components/tile-workspace";
import { ZoomControls } from "@/components/zoom-controls";
import { SourceSelect } from "@/components/viewers/source-select";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { grpOffset, setGrpPixel } from "@/lib/editor/grp-pixels";
import type { PtcFile } from "@/lib/ptc/file";
import { decodePalette } from "@/lib/viewers/col";
import { hex } from "@/lib/viewers/format";
import { grpImage } from "@/lib/viewers/images";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 2;
const BLOCK_SIZE = 8;
const SECTION_SIZE = 64;
const PEN_COUNT = 16;
const HEX_DIGITS = 2;

type Pixel = { x: number; y: number };

// Edits the 256x192 image (GRP). Pixels are palette indices, and each palette row has 16 colours, so the
// palette row picker chooses which 16 the pens use. A drag is one edit, so undo removes a whole stroke.
export function GrpEditor({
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
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [showTransparent, setShowTransparent] = useState(true);
  const [paletteRow, setPaletteRow] = useState(0);
  const [pen, setPen] = useState(1);
  const [tool, setTool] = useState<PaintTool>("select");
  const [pixel, setPixel] = useState<Pixel | null>(null);
  const paletteOffset = paletteRow * COLORS_PER_ROW;

  const source = palettes.find((candidate) => candidate.key === paletteKey) ?? palettes[0];
  const palette = useMemo(() => (source ? decodePalette(source.file.data) : null), [source]);
  const image = useMemo(() => {
    if (!palette) return null;
    return grpImage({ ...file, data }, palette, showTransparent);
  }, [file, data, palette, showTransparent]);

  if (!palette || !image || !source) {
    return <p className="text-sm text-muted-foreground">Loading palette…</p>;
  }

  const highlight: PixelRect | undefined =
    tool === "select" && pixel ? { x: pixel.x, y: pixel.y, width: 1, height: 1 } : undefined;
  const details: DetailRow[] = pixel
    ? indexRows(pixel, data[grpOffset(pixel.x, pixel.y)])
    : [
        ["Pixel", EMPTY],
        ["Colour", EMPTY],
        ["Hex", EMPTY],
        ["Block", EMPTY],
        ["Section", EMPTY],
      ];

  function paint(x: number, y: number) {
    if (tool === "pick" || tool === "select") return;
    const value = paletteOffset + (tool === "eraser" ? ERASE_PEN : pen);
    painting.paint((base) => setGrpPixel(base, x, y, value));
  }

  function pressAt(x: number, y: number) {
    if (tool === "select") {
      setPixel({ x, y });
      return;
    }
    if (tool === "pick") {
      const value = data[grpOffset(x, y)];
      setPaletteRow(Math.floor(value / COLORS_PER_ROW));
      setPen(value % COLORS_PER_ROW);
      setTool("pencil");
      return;
    }
    paint(x, y);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" onKeyDown={painting.onKeyDown}>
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
        <ZoomControls zoom={zoom} onChangeAction={setZoom} />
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
      <SplitView
        main={
          <PixelCanvas
            {...image}
            scale={zoom}
            highlight={highlight}
            crosshair
            onPixelPressAction={pressAt}
            onPixelDragAction={paint}
            onPixelReleaseAction={painting.finishStroke}
          />
        }
        side={
          <>
            <PaletteRows palette={palette} selectedRow={paletteRow} onSelectRowAction={setPaletteRow} />
            <PaintToolButtons tool={tool} onChangeAction={setTool} />
            <PenGrid palette={palette} offset={paletteOffset} count={PEN_COUNT} pen={pen} onSelectAction={setPen} />
            <DetailList rows={details} />
          </>
        }
      />
    </div>
  );
}

const EMPTY = "–";

// The pixel readout the viewer shows: where the pixel is, its palette index and its block and section.
function indexRows(pixel: Pixel, index: number): DetailRow[] {
  return [
    ["Pixel", `${pixel.x}, ${pixel.y}`],
    ["Colour", index],
    ["Hex", hex(index, HEX_DIGITS)],
    ["Block", `${Math.floor(pixel.x / BLOCK_SIZE)}, ${Math.floor(pixel.y / BLOCK_SIZE)}`],
    ["Section", `${Math.floor(pixel.x / SECTION_SIZE)}, ${Math.floor(pixel.y / SECTION_SIZE)}`],
  ];
}
