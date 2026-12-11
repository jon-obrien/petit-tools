"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGE_EVENT = "petit-tools:stored-value-change";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// A preference kept in localStorage. `parse` turns the stored text back into a value, or returns undefined
// when it isn't valid, in which case `fallback` is used. Every component using the same key stays in step.
export function useStoredValue<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | undefined,
): [T, (value: T) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key),
    () => null,
  );
  const stored = raw === null ? undefined : parse(raw);
  const setValue = useCallback(
    (value: T) => {
      window.localStorage.setItem(key, String(value));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [key],
  );
  return [stored ?? fallback, setValue];
}
