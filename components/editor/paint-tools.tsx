"use client";

import { Eraser, MousePointer2, Pencil, Pipette, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Rgb } from "@/lib/viewers/col";
import { cn } from "@/lib/utils";

export type PaintTool = "pencil" | "eraser" | "pick" | "select";

export const ERASE_PEN = 0;
const PEN_COLUMNS = 8;
const ICON_CLASS = "size-4";

const TOOLS: { key: PaintTool; label: string; icon: LucideIcon }[] = [
  { key: "select", label: "Select", icon: MousePointer2 },
  { key: "pencil", label: "Pencil", icon: Pencil },
  { key: "eraser", label: "Eraser", icon: Eraser },
  { key: "pick", label: "Colour pick", icon: Pipette },
];

export function PaintToolButtons({
  tool,
  onChangeAction,
}: {
  tool: PaintTool;
  onChangeAction: (tool: PaintTool) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Tools">
      {TOOLS.map(({ key, label, icon: Icon }) => (
        <Button
          key={key}
          variant={tool === key ? "default" : "outline"}
          size="sm"
          aria-label={label}
          aria-pressed={tool === key}
          title={label}
          onClick={() => onChangeAction(key)}
        >
          <Icon className={ICON_CLASS} />
          {label}
        </Button>
      ))}
    </div>
  );
}

// The pens are the colours of one palette row, numbered 0 to `count` - 1 within the row.
export function PenGrid({
  palette,
  offset,
  count,
  pen,
  onSelectAction,
}: {
  palette: Rgb[];
  offset: number;
  count: number;
  pen: number;
  onSelectAction: (pen: number) => void;
}) {
  return (
    <div
      role="grid"
      aria-label="Pens"
      className="grid w-fit gap-px border bg-border p-px"
      style={{ gridTemplateColumns: `repeat(${PEN_COLUMNS}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: count }, (_, index) => {
        const { r, g, b } = palette[offset + index];
        return (
          <button
            key={index}
            type="button"
            title={`Pen ${index}`}
            aria-label={`Pen ${index}`}
            aria-pressed={index === pen}
            onClick={() => onSelectAction(index)}
            className={cn(
              "size-6 outline-none focus-visible:ring-2",
              index === pen && "relative z-10 outline-2 outline-offset-1 outline-ring",
            )}
            style={{ backgroundColor: `rgb(${r} ${g} ${b})` }}
          />
        );
      })}
    </div>
  );
}
