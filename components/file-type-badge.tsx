import type { PtcType } from "@/lib/ptc/file";

// A text label for a file's type. The theme can replace this with the sprite icons later.
export function FileTypeBadge({ type }: { type: PtcType }) {
  return <span className="shrink-0 border px-1 text-[10px] leading-4 text-muted-foreground">{type}</span>;
}
