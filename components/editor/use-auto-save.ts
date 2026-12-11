"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { registerSaveFlush } from "@/lib/storage/projects";

const SAVE_DELAY_MS = 500;

export type SaveStatus = "saved" | "saving" | "failed";

export const SAVE_STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Saved. Changes save automatically.",
  saving: "Saving…",
  failed: "This change couldn't be saved.",
};

type Save = (data: Uint8Array) => Promise<void>;

// Saves an editor's data shortly after the last change. Saves run one after another, so a slow
// write can't finish after a newer one. Export flushes any pending save first. A save keeps the
// target it was made for, so a change made before switching files still saves to the first file.
export function useAutoSave(onSaveAction: Save) {
  const [status, setStatus] = useState<SaveStatus>("saved");
  const onSaveRef = useRef(onSaveAction);
  const pendingRef = useRef<{ data: Uint8Array; save: Save } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    onSaveRef.current = onSaveAction;
  }, [onSaveAction]);

  const flush = useCallback(() => {
    clearTimeout(timerRef.current);
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      const write = chainRef.current
        .then(() => pending.save(pending.data))
        .then(
          () => {
            if (chainRef.current === write) setStatus("saved");
          },
          () => setStatus("failed"),
        );
      chainRef.current = write;
    }
    return chainRef.current;
  }, []);

  const scheduleSave = useCallback(
    (data: Uint8Array, save: Save = onSaveRef.current) => {
      pendingRef.current = { data, save };
      setStatus("saving");
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => {
    const unregister = registerSaveFlush(flush);
    return () => {
      unregister();
      void flush();
    };
  }, [flush]);

  return { status, scheduleSave };
}
