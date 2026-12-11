"use client";

import { useStoredValue } from "@/lib/use-stored-value";

const STORAGE_KEY = "petit-tools:show-system-files";
const SHOWN_BY_DEFAULT = true;

// Whether the file lists offer the bundled system files. The choice is shared by every list and kept
// between visits.
export function useShowSystemFiles(): [boolean, (show: boolean) => void] {
  return useStoredValue(STORAGE_KEY, SHOWN_BY_DEFAULT, (raw) => raw === "true");
}
