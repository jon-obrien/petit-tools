"use client";

import { useEffect, useState } from "react";
import { parseProjectFile, type PtcFile } from "@/lib/ptc/file";

export type PtcSource = { key: string; url: string };
export type LoadedFile = { file: PtcFile; bytes: Uint8Array };
export type LoadResult = LoadedFile | Error | undefined;

export async function loadPtcFile(url: string): Promise<LoadedFile> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());

  return { file: parseProjectFile(bytes), bytes };
}

export function usePtcFiles(sources: PtcSource[]) {
  const [files, setFiles] = useState<Record<string, LoadResult>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      sources.map(async (source) => {
        try {
          return [source.key, await loadPtcFile(source.url)] as const;
        } catch (error) {
          return [source.key, error instanceof Error ? error : new Error(String(error))] as const;
        }
      }),
    ).then((results) => {
      if (active) setFiles(Object.fromEntries(results));
    });

    return () => {
      active = false;
    };
  }, [sources]);

  return files;
}
