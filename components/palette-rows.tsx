"use client";

import type { Rgb } from "@/lib/viewers/col";

export const PALETTE_ROWS = 16;
export const COLORS_PER_ROW = 16;
const SWATCH_CLASS = "size-2.5";

// The 16 rows of 16 colours in a palette. A CHR uses one row at a time, so this picks which row.
export function PaletteRows({
  palette,
  selectedRow,
  onSelectRowAction,
}: {
  palette: Rgb[];
  selectedRow: number;
  onSelectRowAction: (row: number) => void;
}) {
  return (
    <div role="group" aria-label="Palette rows" className="grid w-fit gap-px border bg-border p-px">
      {Array.from({ length: PALETTE_ROWS }, (_, row) => (
        <button
          key={row}
          type="button"
          title={`Palette row ${row}`}
          aria-label={`Palette row ${row}`}
          aria-pressed={row === selectedRow}
          onClick={() => onSelectRowAction(row)}
          className="relative flex gap-px p-0.5 outline-none focus-visible:ring-2"
        >
          {Array.from({ length: COLORS_PER_ROW }, (_, column) => {
            const { r, g, b } = palette[row * COLORS_PER_ROW + column];
            return <span key={column} className={SWATCH_CLASS} style={{ backgroundColor: `rgb(${r} ${g} ${b})` }} />;
          })}
          {row === selectedRow && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 border-2 border-white shadow-[inset_0_0_0_1px_black]"
            />
          )}
        </button>
      ))}
    </div>
  );
}
