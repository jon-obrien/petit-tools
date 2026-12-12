"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { DetailList } from "@/components/detail-list";
import { HistoryButtons } from "@/components/editor/history-buttons";
import { SAVE_STATUS_TEXT, useAutoSave } from "@/components/editor/use-auto-save";
import { memDetails } from "@/components/viewers/mem-viewer";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import { createHistory, recordChange, redoChange, undoChange, type History } from "@/lib/editor/history";
import type { PtcFile } from "@/lib/ptc/file";
import { ptcTextOf } from "@/lib/ptc/charset";
import { MEM_MAX_CHARS, decodeMem, encodeMem } from "@/lib/viewers/mem";

// Typing with pauses shorter than this is one undo step, so undo doesn't go back a letter at a time.
const TYPING_BURST_MS = 1000;
const UNDO_KEY = "z";
const REDO_KEY = "y";

// Edits a MEM file's text. It saves as you type, and the layout matches the MEM viewer.
export function MemEditor({
  file,
  onSaveAction,
}: {
  file: PtcFile;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const [history, setHistory] = useState<History<string>>(() => createHistory(decodeMem(file.data)));
  const lastChangeRef = useRef(0);
  const { status, scheduleSave } = useAutoSave(onSaveAction);
  const text = history.present;

  function apply(next: History<string>) {
    if (next === history) return;
    setHistory(next);
    scheduleSave(encodeMem(next.present));
  }

  function change(typed: string) {
    const next = ptcTextOf(typed);
    const now = Date.now();
    const continuing = now - lastChangeRef.current < TYPING_BURST_MS;
    lastChangeRef.current = now;
    const recorded = recordChange(history, next);
    apply(continuing ? { ...recorded, past: history.past, present: next } : recorded);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === UNDO_KEY && !event.shiftKey) apply(undoChange(history));
    else if ((key === UNDO_KEY && event.shiftKey) || key === REDO_KEY) apply(redoChange(history));
    else return;
    lastChangeRef.current = 0;
    event.preventDefault();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ViewerToolbar>
        <ViewerStatus>{SAVE_STATUS_TEXT[status]}</ViewerStatus>
        <HistoryButtons
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          onUndoAction={() => apply(undoChange(history))}
          onRedoAction={() => apply(redoChange(history))}
        />
      </ViewerToolbar>
      <div className="flex min-h-0 flex-1 gap-6">
        <textarea
          aria-label="MEM text"
          value={text}
          maxLength={MEM_MAX_CHARS}
          spellCheck={false}
          onChange={(event) => change(event.target.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 resize-none border bg-transparent p-4 pr-6 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
        />
        <DetailList rows={memDetails(text)} />
      </div>
    </div>
  );
}
