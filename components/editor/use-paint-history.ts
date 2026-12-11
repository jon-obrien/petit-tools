"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { SAVE_STATUS_TEXT, useAutoSave } from "@/components/editor/use-auto-save";
import { createHistory, recordChange, redoChange, undoChange, type History } from "@/lib/editor/history";

const UNDO_KEY = "z";
const REDO_KEY = "y";

// Undo, redo and auto-save for a painted file. A drag is one edit: the strokes before `finishStroke`
// are shown but not recorded, so undo removes the whole stroke. When `sourceKey` changes, the history
// starts again from `initial` for the new source.
export function usePaintHistory(
  initial: Uint8Array,
  onSaveAction: (data: Uint8Array) => Promise<void>,
  sourceKey = "",
) {
  const [history, setHistory] = useState(() => createHistory(initial));
  const [historyKey, setHistoryKey] = useState(sourceKey);
  const [stroke, setStroke] = useState<Uint8Array | null>(null);
  const strokeRef = useRef<Uint8Array | null>(null);
  const { status, scheduleSave } = useAutoSave(onSaveAction);

  if (historyKey !== sourceKey) {
    setHistoryKey(sourceKey);
    setHistory(createHistory(initial));
  }

  function apply(next: History<Uint8Array>) {
    if (next === history) return;
    setHistory(next);
    scheduleSave(next.present, onSaveAction);
  }

  function paint(change: (base: Uint8Array) => Uint8Array) {
    const base = strokeRef.current ?? history.present;
    const next = change(base);
    if (next === base) return;
    strokeRef.current = next;
    setStroke(next);
  }

  function finishStroke() {
    const next = strokeRef.current;
    strokeRef.current = null;
    setStroke(null);
    if (next) apply(recordChange(history, next));
  }

  function undo() {
    apply(undoChange(history));
  }

  function redo() {
    apply(redoChange(history));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target instanceof HTMLInputElement || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === UNDO_KEY && !event.shiftKey) undo();
    else if ((key === UNDO_KEY && event.shiftKey) || key === REDO_KEY) redo();
    else return;
    event.preventDefault();
  }

  return {
    data: stroke ?? history.present,
    paint,
    finishStroke,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    status: SAVE_STATUS_TEXT[status],
    onKeyDown,
  };
}
