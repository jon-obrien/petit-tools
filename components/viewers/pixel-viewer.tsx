"use client";

import { useMemo, useState, type ReactNode } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { PixelCanvas, type PixelRect } from "@/components/pixel-canvas";
import { ZoomControls } from "@/components/zoom-controls";
import { SourceSelect } from "@/components/viewers/source-select";
import { ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { decodePalette, type Rgb } from "@/lib/viewers/col";
import type { PixelImage } from "@/lib/viewers/images";
import type { FileSource } from "@/lib/system/use-system";

// Shared by CHR, GRP and SCR: a palette dropdown, optional extra dropdowns, a zoomable image,
// and a readout of the clicked item beside it.
export function PixelViewer({
  palettes,
  defaultZoom,
  renderAction,
  emptyMessage,
  details,
  highlight,
  onPixelClickAction,
  children,
}: {
  palettes: FileSource[];
  defaultZoom: number;
  renderAction: (palette: Rgb[]) => PixelImage | null;
  emptyMessage?: string;
  details?: DetailRow[];
  highlight?: PixelRect;
  onPixelClickAction?: (x: number, y: number) => void;
  children?: ReactNode;
}) {
  const [paletteKey, setPaletteKey] = useState(palettes[0]?.key ?? "");
  const [zoom, setZoom] = useState(defaultZoom);
  const source = palettes.find((candidate) => candidate.key === paletteKey) ?? palettes[0];
  const palette = useMemo(() => (source ? decodePalette(source.file.data) : null), [source]);
  const image = useMemo(() => (palette ? renderAction(palette) : null), [palette, renderAction]);

  if (!palette) return <p className="text-sm text-muted-foreground">Loading palette…</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewerToolbar>
        <div className="flex max-w-2xl flex-wrap gap-4">
          {children}
          <SourceSelect
            id="palette-source"
            label="Palette"
            sources={palettes}
            value={source?.key ?? ""}
            onChangeAction={setPaletteKey}
          />
        </div>
        {image && <ZoomControls zoom={zoom} onChangeAction={setZoom} />}
      </ViewerToolbar>
      {image ? (
        <div className="flex min-h-0 flex-1 overflow-auto pr-3">
          <div className="m-auto flex items-start gap-6">
            <PixelCanvas {...image} scale={zoom} highlight={highlight} onPixelClickAction={onPixelClickAction} />
            {details && <DetailList rows={details} />}
          </div>
        </div>
      ) : emptyMessage ? (
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      ) : null}
    </div>
  );
}
