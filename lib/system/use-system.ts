"use client";

import { useMemo } from "react";
import type { PtcFile } from "@/lib/ptc/file";
import { usePtcFiles, type LoadResult } from "@/lib/ptc/load";
import { SYSTEM_FILE_KEYS, SYSTEM_FONT_KEY, SYSTEM_SOURCES } from "@/lib/system/files";

export type FileSource = { key: string; label: string; file: PtcFile };

export type ViewerSources = {
  font: PtcFile | null;
  palettes: FileSource[];
  tiles: FileSource[];
};

const NO_LOADED: Record<string, LoadResult> = {};

// Each page loads the system files once and passes them to the hooks that need them.
export function useSystemFiles(): Record<string, LoadResult> {
  return usePtcFiles(SYSTEM_SOURCES);
}

// Lists the files a viewer can use, filtered by type: palettes are COL files,
// tile graphics are CHR files. System files come first and the font is the first tile graphic.
export function useViewerSources(
  system: Record<string, LoadResult>,
  loaded: Record<string, LoadResult> = NO_LOADED,
): ViewerSources {
  return useMemo(() => {
    const systemEntries = SYSTEM_FILE_KEYS.flatMap((key) => {
      const entry = system[key];
      return entry && !(entry instanceof Error) ? [{ key, file: entry.file }] : [];
    });
    const font = systemEntries.find((entry) => entry.key === SYSTEM_FONT_KEY)?.file ?? null;
    const systemSource = (entry: { key: string; file: PtcFile }): FileSource => ({
      key: `system:${entry.key}`,
      label: `${entry.key}.PTC (system)`,
      file: entry.file,
    });
    const palettes: FileSource[] = systemEntries
      .filter((entry) => entry.file.type === "COL")
      .map(systemSource);
    const tiles: FileSource[] = [
      ...systemEntries.filter((entry) => entry.key === SYSTEM_FONT_KEY),
      ...systemEntries.filter((entry) => entry.file.type === "CHR" && entry.key !== SYSTEM_FONT_KEY),
    ].map(systemSource);

    for (const [name, entry] of Object.entries(loaded)) {
      if (!entry || entry instanceof Error) continue;
      if (entry.file.type === "COL") palettes.push({ key: `file:${name}`, label: name, file: entry.file });
      if (entry.file.type === "CHR") tiles.push({ key: `file:${name}`, label: name, file: entry.file });
    }

    return { font, palettes, tiles };
  }, [system, loaded]);
}
