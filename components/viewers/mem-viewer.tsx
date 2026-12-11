"use client";

import { useMemo } from "react";
import { DetailList, type DetailRow } from "@/components/detail-list";
import type { PtcFile } from "@/lib/ptc/file";
import { MEM_MAX_CHARS, decodeMem } from "@/lib/viewers/mem";

export function memDetails(text: string): DetailRow[] {
  return [
    ["Characters", `${text.length} / ${MEM_MAX_CHARS}`],
    ["Lines", text.split("\n").length],
  ];
}

export function MemViewer({ file }: { file: PtcFile }) {
  const text = useMemo(() => decodeMem(file.data), [file]);

  return (
    <div className="flex min-h-0 flex-1 gap-6">
      <pre className="min-w-0 flex-1 overflow-auto whitespace-pre-wrap wrap-break-words border p-4 pr-6 font-mono text-sm">
        {text || " "}
      </pre>
      <DetailList rows={memDetails(text)} />
    </div>
  );
}
