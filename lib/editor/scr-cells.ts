import { scrOffset } from "@/lib/viewers/scr";

// Returns a copy with one map cell changed. Returns `data` itself when the cell already has that value.
export function setScrCell(data: Uint8Array, x: number, y: number, value: number) {
  const offset = scrOffset(x, y);
  if (data[offset] === (value & 0xff) && data[offset + 1] === value >> 8) return data;
  const next = data.slice();
  next[offset] = value & 0xff;
  next[offset + 1] = value >> 8;
  return next;
}
