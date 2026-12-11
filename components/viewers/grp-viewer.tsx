"use client";

import { useCallback, useMemo, useState } from "react";
import type { DetailRow } from "@/components/detail-list";
import { TransparencyButton } from "@/components/tile-workspace";
import { PixelViewer } from "@/components/viewers/pixel-viewer";
import type { PtcFile } from "@/lib/ptc/file";
import type { Rgb } from "@/lib/viewers/col";
import { hex } from "@/lib/viewers/format";
import { grpImage } from "@/lib/viewers/images";
import { GRP_WIDTH, decodeGrp } from "@/lib/viewers/grp";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 2;
const BLOCK_SIZE = 8;
const SECTION_SIZE = 64;

export function GrpViewer({ file, palettes }: { file: PtcFile; palettes: FileSource[] }) {
  const [showTransparent, setShowTransparent] = useState(true);
  const render = useCallback((palette: Rgb[]) => grpImage(file, palette, showTransparent), [file, showTransparent]);
  const pixels = useMemo(() => decodeGrp(file.data), [file]);
  const [pixel, setPixel] = useState({ x: 0, y: 0 });

  const index = pixels[pixel.y * GRP_WIDTH + pixel.x];
  const details: DetailRow[] = [
    ["Pixel", `${pixel.x}, ${pixel.y}`],
    ["Colour", index],
    ["Hex", hex(index, 2)],
    ["Block", `${Math.floor(pixel.x / BLOCK_SIZE)}, ${Math.floor(pixel.y / BLOCK_SIZE)}`],
    ["Section", `${Math.floor(pixel.x / SECTION_SIZE)}, ${Math.floor(pixel.y / SECTION_SIZE)}`],
  ];

  return (
    <PixelViewer
      palettes={palettes}
      defaultZoom={DEFAULT_ZOOM}
      renderAction={render}
      details={details}
      highlight={{ x: pixel.x, y: pixel.y, width: 1, height: 1 }}
      onPixelClickAction={(x, y) => setPixel({ x, y })}
    >
      <TransparencyButton pressed={showTransparent} onToggleAction={() => setShowTransparent((on) => !on)} />
    </PixelViewer>
  );
}
