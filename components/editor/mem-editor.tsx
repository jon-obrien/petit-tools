"use client";

import { useState } from "react";
import { DetailList } from "@/components/detail-list";
import { SAVE_STATUS_TEXT, useAutoSave } from "@/components/editor/use-auto-save";
import { memDetails } from "@/components/viewers/mem-viewer";
import { ViewerStatus, ViewerToolbar } from "@/components/viewers/viewer-toolbar";
import type { PtcFile } from "@/lib/ptc/file";
import { MEM_MAX_CHARS, decodeMem, encodeMem } from "@/lib/viewers/mem";

// Edits a MEM file's text. It saves as you type, and the layout matches the MEM viewer.
export function MemEditor({
  file,
  onSaveAction,
}: {
  file: PtcFile;
  onSaveAction: (data: Uint8Array) => Promise<void>;
}) {
  const [text, setText] = useState(() => decodeMem(file.data));
  const { status, scheduleSave } = useAutoSave(onSaveAction);

  function change(next: string) {
    setText(next);
    scheduleSave(encodeMem(next));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ViewerToolbar>
        <ViewerStatus>{SAVE_STATUS_TEXT[status]}</ViewerStatus>
      </ViewerToolbar>
      <div className="flex min-h-0 flex-1 gap-6">
        <textarea
          aria-label="MEM text"
          value={text}
          maxLength={MEM_MAX_CHARS}
          spellCheck={false}
          onChange={(event) => change(event.target.value)}
          className="min-w-0 flex-1 resize-none border bg-transparent p-4 pr-6 font-mono text-sm outline-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50"
        />
        <DetailList rows={memDetails(text)} />
      </div>
    </div>
  );
}
