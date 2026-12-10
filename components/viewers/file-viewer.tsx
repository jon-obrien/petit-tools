"use client";

import { ColViewer } from "@/components/viewers/col-viewer";
import { ChrViewer } from "@/components/viewers/chr-viewer";
import { GrpViewer } from "@/components/viewers/grp-viewer";
import { MemViewer } from "@/components/viewers/mem-viewer";
import { PrgEditor } from "@/components/editor/prg-editor";
import { PrgViewer } from "@/components/viewers/prg-viewer";
import { ScrViewer } from "@/components/viewers/scr-viewer";
import type { PtcFile } from "@/lib/ptc/file";
import type { ViewerSources } from "@/lib/system/use-system";

export function FileViewer({
  name,
  file,
  sources,
  onSaveAction,
}: {
  name: string;
  file: PtcFile;
  sources: ViewerSources;
  onSaveAction?: (data: Uint8Array) => Promise<void>;
}) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <div className="min-w-0 shrink-0">
        <h2 className="truncate font-mono font-medium">{name}</h2>
        <p className="text-xs text-muted-foreground">
          {file.type} · {file.data.length} bytes
        </p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{renderBody(file, sources, onSaveAction)}</div>
    </div>
  );
}

function renderBody(
  file: PtcFile,
  sources: ViewerSources,
  onSaveAction: ((data: Uint8Array) => Promise<void>) | undefined,
) {
  if (file.type === "COL") return <ColViewer file={file} />;
  if (file.type === "MEM") return <MemViewer file={file} />;
  if (file.type === "PRG" && onSaveAction)
    return sources.font ? (
      <PrgEditor file={file} font={sources.font} onSaveAction={onSaveAction} />
    ) : (
      <p className="text-sm text-muted-foreground">Loading…</p>
    );
  if (file.type === "PRG") return <PrgViewer file={file} font={sources.font} />;
  if (file.type === "CHR") return <ChrViewer file={file} palettes={sources.palettes} />;
  if (file.type === "GRP") return <GrpViewer file={file} palettes={sources.palettes} />;
  return <ScrViewer file={file} palettes={sources.palettes} tiles={sources.tiles} />;
}
