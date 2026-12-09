"use client";

import { FileSidebar } from "@/components/layout/file-sidebar";
import { FileViewer } from "@/components/viewers/file-viewer";
import type { LoadResult } from "@/lib/ptc/load";
import { systemId, systemKeyOf } from "@/lib/system/files";
import { useViewerSources } from "@/lib/system/use-system";

export function FileBrowser({
  names,
  systemKeys,
  loaded,
  system,
  selected,
  onSelectAction,
}: {
  names: string[];
  systemKeys: string[];
  loaded: Record<string, LoadResult>;
  system: Record<string, LoadResult>;
  selected: string | null;
  onSelectAction: (name: string) => void;
}) {
  const sources = useViewerSources(system, loaded);
  const systemItems = systemKeys.map((key) => ({ id: systemId(key), label: `${key}.PTC` }));

  const key = selected ? systemKeyOf(selected) : null;
  const entry = key ? system[key] : selected ? loaded[selected] : undefined;
  const name = key ? `${key}.PTC` : selected;

  return (
    <div className="flex min-h-0 flex-1">
      <FileSidebar files={names} system={systemItems} selected={selected} onSelectAction={onSelectAction} />
      <section className="flex min-h-0 min-w-0 flex-1 overflow-hidden p-6">
        {!selected && <Message>No files yet.</Message>}
        {selected && entry === undefined && <Message>Loading…</Message>}
        {selected && entry instanceof Error && <Message>This file can&apos;t be shown yet.</Message>}
        {name && entry && !(entry instanceof Error) && (
          <FileViewer name={name} file={entry.file} sources={sources} />
        )}
      </section>
    </div>
  );
}

function Message({ children }: { children: string }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
