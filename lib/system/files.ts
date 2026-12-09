import type { PtcSource } from "@/lib/ptc/load";

// The bundled system resources, in the order they're listed. Only files a sample program uses are included.
export const SYSTEM_FILE_KEYS = ["COL0", "COL1", "COL2", "FONT", "SPS0", "SPU4", "SPU5", "SPU7", "BGU0", "BGF0"];
export const SYSTEM_FONT_KEY = "FONT";

const SYSTEM_ID_PREFIX = "system:";

export const SYSTEM_SOURCES: PtcSource[] = SYSTEM_FILE_KEYS.map((key) => ({
  key,
  url: `/assets/system/${key}.PTC`,
}));

export function systemId(key: string) {
  return `${SYSTEM_ID_PREFIX}${key}`;
}

export function systemKeyOf(id: string): string | null {
  return id.startsWith(SYSTEM_ID_PREFIX) ? id.slice(SYSTEM_ID_PREFIX.length) : null;
}
