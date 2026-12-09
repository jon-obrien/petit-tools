"use client";

import { useCallback, useMemo, useState } from "react";
import type { DetailRow } from "@/components/detail-list";
import { PixelViewer } from "@/components/viewers/pixel-viewer";
import { SourceSelect } from "@/components/viewers/source-select";
import { TILE_SIZE } from "@/lib/viewers/chr";
import type { PtcFile } from "@/lib/ptc/file";
import type { Rgb } from "@/lib/viewers/col";
import { hex } from "@/lib/viewers/format";
import { scrImage } from "@/lib/viewers/images";
import { SCR_TILES, decodeScr, scrTile } from "@/lib/viewers/scr";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 1;
const TILE_PLACEHOLDER = "Choose tile graphics";
const EMPTY_MESSAGE = "Choose tile graphics to draw this map.";

const FLIP_LABELS = { none: "None", horizontal: "Horizontal", vertical: "Vertical", both: "Horizontal and vertical" };

// An SCR file only stores the map. The tile graphics come from a CHR file that the program loads,
// so there is no default and nothing is drawn until one is chosen.
export function ScrViewer({
  file,
  palettes,
  tiles,
}: {
  file: PtcFile;
  palettes: FileSource[];
  tiles: FileSource[];
}) {
  const [tileKey, setTileKey] = useState("");
  const tile = tiles.find((candidate) => candidate.key === tileKey);
  const values = useMemo(() => decodeScr(file.data), [file]);
  const [pixel, setPixel] = useState({ x: 0, y: 0 });

  const render = useCallback(
    (palette: Rgb[]) => (tile ? scrImage(file, palette, tile.file) : null),
    [file, tile],
  );

  const column = Math.floor(pixel.x / TILE_SIZE);
  const row = Math.floor(pixel.y / TILE_SIZE);
  const raw = values[row * SCR_TILES + column];
  const cell = scrTile(raw);
  const flip =
    cell.horizontalFlip && cell.verticalFlip
      ? FLIP_LABELS.both
      : cell.horizontalFlip
        ? FLIP_LABELS.horizontal
        : cell.verticalFlip
          ? FLIP_LABELS.vertical
          : FLIP_LABELS.none;
  const details: DetailRow[] = [
    ["Cell", `${column}, ${row}`],
    ["Tile", cell.character],
    ["Hex", hex(cell.character, 3)],
    ["Flip", flip],
    ["Palette row", cell.palette],
    ["Raw", hex(raw, 4)],
  ];

  return (
    <PixelViewer
      palettes={palettes}
      defaultZoom={DEFAULT_ZOOM}
      renderAction={render}
      emptyMessage={EMPTY_MESSAGE}
      details={details}
      highlight={{ x: column * TILE_SIZE, y: row * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE }}
      onPixelClickAction={(x, y) => setPixel({ x, y })}
    >
      <SourceSelect
        id="tile-source"
        label="Tile graphics"
        sources={tiles}
        value={tile?.key ?? ""}
        onChangeAction={setTileKey}
        placeholder={TILE_PLACEHOLDER}
      />
    </PixelViewer>
  );
}
