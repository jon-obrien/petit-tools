"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { TransparencyButton } from "@/components/tile-workspace";
import type { DetailRow } from "@/components/detail-list";
import { PixelViewer } from "@/components/viewers/pixel-viewer";
import { ScrBankPicker } from "@/components/viewers/scr-bank-picker";
import type { ScrView } from "@/components/viewers/scr-layer-picker";
import type { ScrBanking } from "@/components/viewers/use-scr-banks";
import { TILE_SIZE } from "@/lib/viewers/chr";
import type { Rgb } from "@/lib/viewers/col";
import { hex } from "@/lib/viewers/format";
import { scrImage, scrLayersImage } from "@/lib/viewers/images";
import { SCR_TILES, decodeScr, flipLabel, scrTile } from "@/lib/viewers/scr";
import type { FileSource } from "@/lib/system/use-system";

const DEFAULT_ZOOM = 1;
const EMPTY_MESSAGE = "The tile graphics for this map aren't available.";
const LAYER_EMPTY_MESSAGE = "Choose a file for this layer.";

// An SCR file only stores one layer of the map. The layers and banks are chosen here, and each bank draws from
// the CHR file it is set to.
export function ScrViewer({
  view,
  banking,
  palettes,
  tiles,
  layerPicker,
}: {
  view: ScrView;
  banking: ScrBanking;
  palettes: FileSource[];
  tiles: FileSource[];
  layerPicker: ReactNode;
}) {
  const { layers, active, simultaneous } = view;
  const { bank, setBank, bankKey, setBankKey, banks } = banking;
  const file = layers[active];
  const values = useMemo(() => (file ? decodeScr(file.data) : []), [file]);
  const [pixel, setPixel] = useState({ x: 0, y: 0 });
  const [showTransparent, setShowTransparent] = useState(true);

  const render = useCallback(
    (palette: Rgb[]) => {
      if (simultaneous) return scrLayersImage(layers.background, layers.foreground, palette, banks, showTransparent);
      return file ? scrImage(file, palette, banks, false, showTransparent) : null;
    },
    [file, layers, simultaneous, banks, showTransparent],
  );

  const column = Math.floor(pixel.x / TILE_SIZE);
  const row = Math.floor(pixel.y / TILE_SIZE);
  const raw = values[row * SCR_TILES + column];
  const details: DetailRow[] | undefined =
    raw === undefined
      ? undefined
      : [
          ["Cell", `${column}, ${row}`],
          ["Tile", scrTile(raw).character],
          ["Hex", hex(scrTile(raw).character, 3)],
          ["Flip", flipLabel(scrTile(raw))],
          ["Palette row", scrTile(raw).palette],
          ["Raw", hex(raw, 4)],
        ];

  return (
    <PixelViewer
      palettes={palettes}
      defaultZoom={DEFAULT_ZOOM}
      renderAction={render}
      emptyMessage={file || simultaneous ? EMPTY_MESSAGE : LAYER_EMPTY_MESSAGE}
      details={details}
      highlight={{ x: column * TILE_SIZE, y: row * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE }}
      onPixelClickAction={(x, y) => setPixel({ x, y })}
      sideTop={
        <>
          {layerPicker}
          <ScrBankPicker
            bank={bank}
            onBankAction={setBank}
            tiles={tiles}
            bankKey={bankKey}
            onBankKeyAction={setBankKey}
          />
        </>
      }
    >
      <TransparencyButton pressed={showTransparent} onToggleAction={() => setShowTransparent((on) => !on)} />
    </PixelViewer>
  );
}
