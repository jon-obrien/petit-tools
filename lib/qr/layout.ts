export const ECC_LEVELS = ["L", "M", "Q", "H"] as const;
export type EccLevel = (typeof ECC_LEVELS)[number];

export const ECC_LABELS: Record<EccLevel, string> = {
  L: "L (7%)",
  M: "M (15%)",
  Q: "Q (25%)",
  H: "H (30%)",
};

export const DEFAULT_VERSION = 20;
export const SIZE_PRESETS = [
  { label: "Extra small", version: 5 },
  { label: "Small", version: 10 },
  { label: "Medium", version: 15 },
  { label: "Large", version: 20 },
  { label: "Extra large", version: 25 },
] as const;

export function sideLength(version: number) {
  return 17 + version * 4;
}

export const QUIET_MODULES = 10;
export const CAPTION_HEIGHT = 16;
export const MERGED_HEADER_HEIGHT = 24;

export type QrLayout = {
  zoom: number;
  numbering: boolean;
};

export function cellSize(modules: number, layout: Pick<QrLayout, "zoom">) {
  const width = (modules + QUIET_MODULES * 2) * layout.zoom;
  return { width, height: width + CAPTION_HEIGHT };
}
