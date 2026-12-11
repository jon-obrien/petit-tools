"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "petit-tools:show-system-files";
const CHANGE_EVENT = "petit-tools:show-system-files-change";
const SHOWN_BY_DEFAULT = true;

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readShown() {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === null ? SHOWN_BY_DEFAULT : stored === "true";
}

// Whether the file lists offer the bundled system files. The choice is shared by every list and kept
// between visits.
export function useShowSystemFiles(): [boolean, (show: boolean) => void] {
  const shown = useSyncExternalStore(subscribe, readShown, () => SHOWN_BY_DEFAULT);
  const setShown = useCallback((show: boolean) => {
    window.localStorage.setItem(STORAGE_KEY, String(show));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [shown, setShown];
}
