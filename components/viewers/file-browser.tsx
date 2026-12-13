"use client";

import { FileTypeBadge } from "@/components/file-type-badge";
import { FileSidebar } from "@/components/layout/file-sidebar";
import { FileViewer } from "@/components/viewers/file-viewer";
import type { PtcType } from "@/lib/ptc/file";
import type { LoadResult } from "@/lib/ptc/load";
import { systemId, systemKeyOf } from "@/lib/system/files";
import { useViewerSources } from "@/lib/system/use-system";

const NO_LOADED: Record<string, LoadResult> = {};

export function FileBrowser({
  names,
  systemKeys,
  loaded,
  system,
  selected,
  onSelectAction,
  onNewFileAction,
  onImportAction,
  onDownloadAction,
  onDuplicateAction,
  onRenameAction,
  onDeleteAction,
  onSaveFileAction,
  onCopyAction,
  labelAction = (name: string) => name,
  systemOnly = false,
}: {
  names: string[];
  systemKeys: string[];
  loaded: Record<string, LoadResult>;
  system: Record<string, LoadResult>;
  selected: string | null;
  onSelectAction: (name: string) => void;
  onNewFileAction?: (type: PtcType) => void;
  onImportAction?: () => void;
  onDownloadAction: (id: string) => void;
  onDuplicateAction?: (name: string) => void;
  onRenameAction?: (name: string) => void;
  onDeleteAction?: (name: string) => void;
  onSaveFileAction?: (name: string, data: Uint8Array) => Promise<void>;
  onCopyAction?: (id: string) => void;
  labelAction?: (name: string) => string;
  // The system files project lists only the system files as viewer sources, not its own copies of them.
  systemOnly?: boolean;
}) {
  const sources = useViewerSources(system, systemOnly ? NO_LOADED : loaded);
  const fileItems = names.map((name) => ({ id: name, label: labelAction(name), badge: badgeFor(loaded[name]) }));
  const systemItems = systemKeys.map((key) => ({
    id: systemId(key),
    label: `${key}.PTC`,
    badge: badgeFor(system[key]),
  }));

  const key = selected ? systemKeyOf(selected) : null;
  const entry = key ? system[key] : selected ? loaded[selected] : undefined;
  const name = key ? `${key}.PTC` : selected ? labelAction(selected) : null;
  const scrFiles = names.flatMap((fileName) => {
    const candidate = loaded[fileName];
    return candidate && !(candidate instanceof Error) && candidate.file.type === "SCR"
      ? [{ key: fileName, label: labelAction(fileName), file: candidate.file }]
      : [];
  });

  return (
    <div className="flex min-h-0 flex-1">
      <FileSidebar
        files={fileItems}
        system={systemItems}
        selected={selected}
        onSelectAction={onSelectAction}
        onNewFileAction={onNewFileAction}
        onImportAction={onImportAction}
        onDownloadAction={onDownloadAction}
        onDuplicateAction={onDuplicateAction}
        onRenameAction={onRenameAction}
        onDeleteAction={onDeleteAction}
        onCopyAction={onCopyAction}
      />
      <section data-editor-area className="flex min-h-0 min-w-0 flex-1 overflow-y-auto p-6 md:overflow-hidden">
        {!selected && <Message>No files yet.</Message>}
        {selected && entry === undefined && <Message>Loading…</Message>}
        {selected && entry instanceof Error && <Message>This file can&apos;t be shown yet.</Message>}
        {name && entry && !(entry instanceof Error) && (
          <FileViewer
            key={selected}
            name={name}
            fileKey={selected ?? undefined}
            file={entry.file}
            sources={sources}
            scrFiles={scrFiles}
            onSaveAction={onSaveFileAction && selected && !key ? (data) => onSaveFileAction(selected, data) : undefined}
            onSaveFileAction={onSaveFileAction && !key ? onSaveFileAction : undefined}
            onRenameAction={onRenameAction && selected && !key ? () => onRenameAction(selected) : undefined}
          />
        )}
      </section>
    </div>
  );
}

// Files that are still loading, or that can't be read, have no type to show yet.
function badgeFor(entry: LoadResult | undefined) {
  return entry && !(entry instanceof Error) ? <FileTypeBadge type={entry.file.type} /> : undefined;
}

function Message({ children }: { children: string }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
