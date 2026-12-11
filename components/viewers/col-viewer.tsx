"use client";

import { useState } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import { ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import type { PtcFile } from "@/lib/ptc/file";
import { BYTES_PER_COLOR, decodePalette, type Rgb } from "@/lib/viewers/col";
import { hex } from "@/lib/viewers/format";
import { cn } from "@/lib/utils";

const PALETTE_COLUMNS = 16;
const SWATCH_SIZE = "1.5rem";

const toHex = (color: Rgb) => "#" + [color.r, color.g, color.b].map((n) => n.toString(16).padStart(2, "0")).join("");

export function ColViewer({ file }: { file: PtcFile }) {
  const palette = decodePalette(file.data);
  const [selected, setSelected] = useState(0);
  const color = palette[selected];
  const raw = file.data[selected * BYTES_PER_COLOR] | (file.data[selected * BYTES_PER_COLOR + 1] << 8);
  const details: DetailRow[] = [
    ["Index", selected],
    ["Hex", toHex(color)],
    ["RGB", `${color.r}, ${color.g}, ${color.b}`],
    ["Raw", hex(raw, 4)],
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewerToolbar />
      <div className="flex min-h-0 flex-1 overflow-auto pr-3 [scrollbar-gutter:stable]">
        <div className="m-auto flex flex-wrap gap-6">
          <div
            role="grid"
            aria-label="Palette colours"
            style={{ gridTemplateColumns: `repeat(${PALETTE_COLUMNS}, ${SWATCH_SIZE})` }}
            className="grid gap-px border bg-border"
          >
            {palette.map((swatch, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Colour ${index}`}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                style={{ backgroundColor: toHex(swatch) }}
                className={cn(
                  "size-6 outline-none focus-visible:ring-2",
                  index === selected && "ring-2 ring-foreground",
                )}
              />
            ))}
          </div>
          <DetailList rows={details} />
        </div>
      </div>
    </div>
  );
}
