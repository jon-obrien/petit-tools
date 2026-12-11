"use client";

import { useMemo, useState, type ReactNode } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { PaintToolButtons, type PaintTool } from "@/components/editor/paint-tools";
import { usePaintHistory } from "@/components/editor/use-paint-history";
import { COLORS_PER_ROW, PaletteRows } from "@/components/palette-rows";
import { SplitView } from "@/components/split-view";
import { PixelCanvas, type PixelRect } from "@/components/pixel-canvas";
import { TransparencyButton } from "@/components/tile-workspace";
import { ZoomControls } from "@/components/zoom-controls";
import { Button } from "@/components/ui/button";
import { ScrBankPicker } from "@/components/viewers/scr-bank-picker";
import type { ScrView } from "@/components/viewers/scr-layer-picker";
import { SourceSelect } from "@/components/viewers/source-select";
import type { ScrBanking } from "@/components/viewers/use-scr-banks";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { setScrCell } from "@/lib/editor/scr-cells";
import { decodePalette } from "@/lib/viewers/col";
import { TILE_SIZE } from "@/lib/viewers/chr";
import { hex } from "@/lib/viewers/format";
import { CHR_TILES_PER_ROW, chrImage, scrImage, scrLayersImage } from "@/lib/viewers/images";
import {
  SCR_BANK_TILES,
  SCR_TILES,
  decodeScr,
  encodeScrTile,
  flipLabel,
  scrBankOf,
  scrTile,
  type ScrTile,
} from "@/lib/viewers/scr";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 1;
const SHEET_SCALE = 2;
const ERASED_CELL = 0;
const DEFAULT_BRUSH: ScrTile = { character: 0, horizontalFlip: false, verticalFlip: false, palette: 0 };
const EMPTY_MESSAGE = "The tile graphics for this bank aren't available.";
const LAYER_EMPTY_MESSAGE = "Choose a file for this layer.";
const EMPTY_DATA = new Uint8Array(0);
const HEX_DIGITS = 3;
const RAW_DIGITS = 4;
const EMPTY_VALUE = "–";

type Cell = { x: number; y: number };

// Edits the map (SCR) of the active layer. Each cell holds a tile number, flips and a palette row. The brush
// sets those for the pencil. Drawing the tiles themselves happens in the CHR editor.
export function ScrEditor({
  view,
  banking,
  palettes,
  tiles,
  layerPicker,
  onSaveAction,
}: {
  view: ScrView;
  banking: ScrBanking;
  palettes: FileSource[];
  tiles: FileSource[];
  layerPicker: ReactNode;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const { layers, active, activeKey, simultaneous } = view;
  const activeFile = layers[active];
  const painting = usePaintHistory(activeFile?.data ?? EMPTY_DATA, onSaveAction, activeKey);
  const { data } = painting;
  const [paletteKey, setPaletteKey] = useState(palettes[0]?.key ?? "");
  const [showTransparent, setShowTransparent] = useState(true);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [brush, setBrush] = useState<ScrTile>(DEFAULT_BRUSH);
  const [tool, setTool] = useState<PaintTool>("select");
  const [cell, setCell] = useState<Cell | null>(null);
  const { bank, setBank, bankKey, setBankKey, banks } = banking;

  const source = palettes.find((candidate) => candidate.key === paletteKey) ?? palettes[0];
  const palette = useMemo(() => (source ? decodePalette(source.file.data) : null), [source]);
  const bankFile = banks[bank];
  const values = useMemo(() => (activeFile ? decodeScr(data) : []), [activeFile, data]);
  const map = useMemo(() => {
    if (!palette || !activeFile) return null;
    const live = { ...activeFile, data };
    if (!simultaneous) return scrImage(live, palette, banks, false, showTransparent);
    return scrLayersImage(
      active === "background" ? live : layers.background,
      active === "foreground" ? live : layers.foreground,
      palette,
      banks,
      showTransparent,
    );
  }, [palette, activeFile, data, simultaneous, active, layers, banks, showTransparent]);
  const sheet = useMemo(
    () => (palette && bankFile ? chrImage(bankFile, palette, showTransparent, brush.palette * COLORS_PER_ROW) : null),
    [palette, bankFile, showTransparent, brush.palette],
  );

  if (!palette || !source) {
    return <p className="text-sm text-muted-foreground">Loading palette…</p>;
  }

  function cellAt(x: number, y: number): Cell {
    return { x: Math.floor(x / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
  }

  function paint(x: number, y: number) {
    if (tool === "pick" || tool === "select") return;
    const target = cellAt(x, y);
    const value = tool === "eraser" ? ERASED_CELL : encodeScrTile(brush);
    painting.paint((base) => setScrCell(base, target.x, target.y, value));
  }

  function pressAt(x: number, y: number) {
    const target = cellAt(x, y);
    if (tool === "select") {
      setCell(target);
      return;
    }
    if (tool === "pick") {
      setBrush(scrTile(values[target.y * SCR_TILES + target.x]));
      setTool("pencil");
      return;
    }
    paint(x, y);
  }

  function pickTile(x: number, y: number) {
    const column = Math.floor(x / TILE_SIZE) % CHR_TILES_PER_ROW;
    const row = Math.floor(y / TILE_SIZE);
    setBrush((current) => ({ ...current, character: bank * SCR_BANK_TILES + row * CHR_TILES_PER_ROW + column }));
  }

  function toggleFlip(key: "horizontalFlip" | "verticalFlip") {
    setBrush((current) => ({ ...current, [key]: !current[key] }));
  }

  function setPalette(palette: number) {
    setBrush((current) => ({ ...current, palette }));
  }

  const toolbar = (
    <ViewerToolbar>
      <div className="flex max-w-2xl flex-wrap gap-4">
        <SourceSelect
          id="palette-source"
          label="Palette"
          sources={palettes}
          value={source.key}
          onChangeAction={setPaletteKey}
          swatches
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
  );

  const selected = cell ? values[cell.y * SCR_TILES + cell.x] : undefined;
  const highlight: PixelRect | undefined =
    tool === "select" && cell
      ? { x: cell.x * TILE_SIZE, y: cell.y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE }
      : undefined;
  const inBank = scrBankOf(brush.character) === bank;
  const inBankTile = brush.character % SCR_BANK_TILES;
  const sheetHighlight: PixelRect | undefined = inBank
    ? {
        x: (inBankTile % CHR_TILES_PER_ROW) * TILE_SIZE,
        y: Math.floor(inBankTile / CHR_TILES_PER_ROW) * TILE_SIZE,
        width: TILE_SIZE,
        height: TILE_SIZE,
      }
    : undefined;
  const details: DetailRow[] =
    cell && selected !== undefined
      ? [
          ["Cell", `${cell.x}, ${cell.y}`],
          ["Tile", scrTile(selected).character],
          ["Hex", hex(scrTile(selected).character, HEX_DIGITS)],
          ["Flip", flipLabel(scrTile(selected))],
          ["Palette row", scrTile(selected).palette],
          ["Raw", hex(selected, RAW_DIGITS)],
        ]
      : [
          ["Cell", EMPTY_VALUE],
          ["Tile", EMPTY_VALUE],
          ["Hex", EMPTY_VALUE],
          ["Flip", EMPTY_VALUE],
          ["Palette row", EMPTY_VALUE],
          ["Raw", EMPTY_VALUE],
        ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" onKeyDown={painting.onKeyDown}>
      {toolbar}
      <SplitView
        main={
          map ? (
            <PixelCanvas
              {...map}
              scale={zoom}
              highlight={highlight}
              onPixelPressAction={pressAt}
              onPixelDragAction={paint}
              onPixelReleaseAction={painting.finishStroke}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{activeFile ? EMPTY_MESSAGE : LAYER_EMPTY_MESSAGE}</p>
          )
        }
        side={
          <>
            {layerPicker}
            <ScrBankPicker
              bank={bank}
              onBankAction={setBank}
              tiles={tiles}
              bankKey={bankKey}
              onBankKeyAction={setBankKey}
            >
              <span className="pb-1 font-mono text-sm text-muted-foreground">#{brush.character}</span>
            </ScrBankPicker>
            {sheet && (
              <PixelCanvas {...sheet} scale={SHEET_SCALE} highlight={sheetHighlight} onPixelClickAction={pickTile} />
            )}
            <div className="flex flex-wrap gap-1" role="group" aria-label="Flip">
              <Button
                variant={brush.horizontalFlip ? "default" : "outline"}
                size="sm"
                aria-pressed={brush.horizontalFlip}
                onClick={() => toggleFlip("horizontalFlip")}
              >
                Flip horizontal
              </Button>
              <Button
                variant={brush.verticalFlip ? "default" : "outline"}
                size="sm"
                aria-pressed={brush.verticalFlip}
                onClick={() => toggleFlip("verticalFlip")}
              >
                Flip vertical
              </Button>
            </div>
            <PaintToolButtons tool={tool} onChangeAction={setTool} />
            <PaletteRows palette={palette} selectedRow={brush.palette} onSelectRowAction={setPalette} />
            <DetailList rows={details} />
          </>
        }
      />
    </div>
  );
}
