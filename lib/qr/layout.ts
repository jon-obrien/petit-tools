export const ECC_LEVELS = ["L", "M", "Q", "H"] as const;
export type EccLevel = (typeof ECC_LEVELS)[number];

export const ECC_LABELS: Record<EccLevel, string> = {
  L: "L (7%)",
  M: "M (15%)",
  Q: "Q (25%)",
  H: "H (30%)",
};

export const DEFAULT_VERSION = 20;
export const DEFAULT_ZOOM = 2;
export const ZOOM_LEVELS = [1, 2, 3, 4, 5];
export const DEFAULT_PER_ROW = 5;
export const MIN_PER_ROW = 1;
export const MAX_PER_ROW = 10;
export const SIZE_PRESETS = [
  { label: "Extra small", version: 5 },
  { label: "Small", version: 10 },
  { label: "Medium", version: 15 },
  { label: "Large", version: 20 },
  { label: "Extra large", version: 25 },
] as const;

const SIDE_BASE_MODULES = 17;
const MODULES_PER_VERSION = 4;

export function sideLength(version: number) {
  return SIDE_BASE_MODULES + version * MODULES_PER_VERSION;
}

export const QUIET_MODULES = 10;
export const CAPTION_LINE_HEIGHT = 16;
export const MERGED_HEADER_HEIGHT = 24;

export type QrLayout = {
  zoom: number;
  numbering: boolean;
  showName: boolean;
};

export function captionHeight(layout: Pick<QrLayout, "numbering" | "showName">) {
  const lines = layout.showName && layout.numbering ? 2 : 1;

  return CAPTION_LINE_HEIGHT * lines;
}

export function cellSize(modules: number, layout: Pick<QrLayout, "zoom" | "numbering" | "showName">) {
  const width = (modules + QUIET_MODULES * 2) * layout.zoom;

  return { width, height: width + captionHeight(layout) };
}
