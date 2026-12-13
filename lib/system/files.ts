import { assetUrl } from "@/lib/base-path";
import type { PtcSource } from "@/lib/ptc/load";

// The bundled system resources, in the order they're listed. These are the files the sample programs use, plus
// the other tile banks from the device that can be used in a screen map.
export const SYSTEM_FILE_KEYS = [
  "COL0",
  "COL1",
  "COL2",
  "FONT",
  "SPS0",
  "SPS1",
  "SPU0",
  "SPU1",
  "SPU2",
  "SPU3",
  "SPU4",
  "SPU5",
  "SPU6",
  "SPU7",
  "SPD0",
  "SPD1",
  "SPD2",
  "SPD3",
  "SPD4",
  "SPD5",
  "SPD6",
  "SPD7",
  "BGU0",
  "BGU1",
  "BGU2",
  "BGU3",
  "BGF0",
  "BGF1",
  "BGD0",
  "BGD1",
  "BGD2",
  "BGD3",
  "ALPHASH0",
  "ALPHASH1",
  "KANASHF0",
  "KANASHF1",
  "KIGOU0",
  "KIGOU1",
  "KIGOUSH0",
  "KIGOUSH1",
  "MKANA0",
  "MKANA1",
  "MKANASH0",
  "MKANASH1",
  "MKIGOU0",
  "MKIGOU1",
  "MKIGSH0",
  "MKIGSH1",
  "MALPHSH0",
  "MALPHSH1",
  "LOADER",
  "MCHRENC",
];
export const SYSTEM_FONT_KEY = "FONT";
// The tile graphics for banks 0 to 3 of a screen map, in bank order.
export const SCR_BANK_KEYS = ["BGU0", "BGU1", "BGU2", "BGU3"];

const SYSTEM_ID_PREFIX = "system:";

export const SYSTEM_SOURCES: PtcSource[] = SYSTEM_FILE_KEYS.map((key) => ({
  key,
  url: assetUrl(`/assets/system/${key}.PTC`),
}));

export function systemId(key: string) {
  return `${SYSTEM_ID_PREFIX}${key}`;
}

export function systemKeyOf(id: string): string | null {
  return id.startsWith(SYSTEM_ID_PREFIX) ? id.slice(SYSTEM_ID_PREFIX.length) : null;
}
