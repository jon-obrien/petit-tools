"use client";

import { useCallback, useState } from "react";
import type { DetailRow } from "@/components/detail-list";
import { PixelViewer } from "@/components/viewers/pixel-viewer";
import { CHR_TILE_COUNT, TILE_SIZE } from "@/lib/viewers/chr";
import { hex } from "@/lib/viewers/format";
import type { Rgb } from "@/lib/viewers/col";
import { CHR_TILES_PER_ROW, chrImage } from "@/lib/viewers/images";
import type { PtcFile } from "@/lib/ptc/file";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 3;

export function ChrViewer({ file, palettes }: { file: PtcFile; palettes: FileSource[] }) {
  const render = useCallback((palette: Rgb[]) => chrImage(file, palette), [file]);
  const [pixel, setPixel] = useState({ x: 0, y: 0 });

  const column = Math.floor(pixel.x / TILE_SIZE);
  const row = Math.floor(pixel.y / TILE_SIZE);
  const tile = row * CHR_TILES_PER_ROW + column;
  const bytesPerTile = file.data.length / CHR_TILE_COUNT;
  const details: DetailRow[] = [
    ["Tile", tile],
    ["Hex", hex(tile, 2)],
    ["Row, column", `${row}, ${column}`],
    ["Offset", hex(tile * bytesPerTile, 4)],
  ];

  return (
    <PixelViewer
      palettes={palettes}
      defaultZoom={DEFAULT_ZOOM}
      renderAction={render}
      details={details}
      highlight={{ x: column * TILE_SIZE, y: row * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE }}
      onPixelClickAction={(x, y) => setPixel({ x, y })}
    />
  );
}
