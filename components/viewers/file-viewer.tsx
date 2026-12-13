"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import { ChrEditor } from "@/components/editor/chr-editor";
import { ColEditor } from "@/components/editor/col-editor";
import { GrpEditor } from "@/components/editor/grp-editor";
import { MemEditor } from "@/components/editor/mem-editor";
import { ColViewer } from "@/components/viewers/col-viewer";
import { ChrViewer } from "@/components/viewers/chr-viewer";
import { ViewerSlotsContext } from "@/components/viewers/viewer-toolbar";
import { GrpViewer } from "@/components/viewers/grp-viewer";
import { MemViewer } from "@/components/viewers/mem-viewer";
import { PrgEditor } from "@/components/editor/prg-editor";
import { PrgViewer } from "@/components/viewers/prg-viewer";
import { ScrWorkspace } from "@/components/viewers/scr-workspace";
import { editSizeProblem } from "@/lib/editor/guard";
import type { PtcFile } from "@/lib/ptc/file";
import type { FileSource, ViewerSources } from "@/lib/system/use-system";

// `scrFiles` are the project's SCR files, which a screen map can use for its layers. `fileKey` identifies
// the open file among them; it defaults to the name.
export function FileViewer({
  name,
  fileKey,
  file,
  sources,
  scrFiles = [],
  onSaveAction,
  onSaveFileAction,
  onRenameAction,
}: {
  name: string;
  fileKey?: string;
  file: PtcFile;
  sources: ViewerSources;
  scrFiles?: FileSource[];
  onSaveAction?: (data: Uint8Array) => Promise<void>;
  onSaveFileAction?: (key: string, data: Uint8Array) => Promise<void>;
  onRenameAction?: () => void;
}) {
  const key = fileKey ?? name;
  const scr = {
    key,
    files: scrFiles.some((candidate) => candidate.key === key) ? scrFiles : [{ key, label: name, file }, ...scrFiles],
    onSaveFileAction,
  };
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<HTMLSpanElement | null>(null);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      <div className="flex min-w-0 shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {onRenameAction ? (
            <button
              type="button"
              title="Rename file"
              onClick={onRenameAction}
              className="group -mx-2 flex max-w-full items-center gap-2 px-2 py-1 text-left hover:bg-accent"
            >
              <span className="truncate font-mono font-medium">{name}</span>
              <Pencil className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          ) : (
            <h2 className="truncate font-mono font-medium">{name}</h2>
          )}
          <p className="text-xs text-muted-foreground">
            {file.type} · {file.data.length} bytes
            <span ref={setStatus} className="ml-3" />
          </p>
        </div>
        <div ref={setControls} className="min-w-0" />
      </div>
      <ViewerSlotsContext.Provider value={{ controls, status }}>
        <div className="flex min-h-0 flex-1 flex-col">{renderBody(file, sources, onSaveAction, scr)}</div>
      </ViewerSlotsContext.Provider>
    </div>
  );
}

function renderBody(
  file: PtcFile,
  sources: ViewerSources,
  onSaveAction: ((data: Uint8Array) => Promise<void>) | undefined,
  scr: { key: string; files: FileSource[]; onSaveFileAction?: (key: string, data: Uint8Array) => Promise<void> },
) {
  if (file.type === "COL" && onSaveAction) {
    const problem = editSizeProblem(file);
    return problem ? (
      <p className="text-sm text-muted-foreground">{problem}</p>
    ) : (
      <ColEditor file={file} onSaveAction={onSaveAction} />
    );
  }
  if (file.type === "CHR" && onSaveAction) {
    const problem = editSizeProblem(file);
    return problem ? (
      <p className="text-sm text-muted-foreground">{problem}</p>
    ) : (
      <ChrEditor file={file} palettes={sources.palettes} onSaveAction={onSaveAction} />
    );
  }
  if (file.type === "GRP" && onSaveAction) {
    const problem = editSizeProblem(file);
    return problem ? (
      <p className="text-sm text-muted-foreground">{problem}</p>
    ) : (
      <GrpEditor file={file} palettes={sources.palettes} onSaveAction={onSaveAction} />
    );
  }
  if (file.type === "SCR" && scr.onSaveFileAction) {
    const problem = editSizeProblem(file);
    return problem ? (
      <p className="text-sm text-muted-foreground">{problem}</p>
    ) : (
      <ScrWorkspace
        fileKey={scr.key}
        files={scr.files}
        tiles={sources.tiles}
        palettes={sources.palettes}
        onSaveFileAction={scr.onSaveFileAction}
      />
    );
  }
  if (file.type === "MEM" && onSaveAction) {
    const problem = editSizeProblem(file);
    return problem ? (
      <p className="text-sm text-muted-foreground">{problem}</p>
    ) : sources.font ? (
      <MemEditor file={file} font={sources.font} onSaveAction={onSaveAction} />
    ) : (
      <p className="text-sm text-muted-foreground">Loading…</p>
    );
  }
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
  return <ScrWorkspace fileKey={scr.key} files={scr.files} tiles={sources.tiles} palettes={sources.palettes} />;
}
