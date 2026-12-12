import type { ExportFile } from "@/components/export-dialog";
import { assetUrl } from "@/lib/base-path";
import { ptcFileNameFor, toPtcBytes } from "@/lib/ptc/file";
import { loadPtcFile, type PtcSource } from "@/lib/ptc/load";
import type { Project } from "@/lib/projects";
import { SYSTEM_SOURCES } from "@/lib/system/files";
import { listUserFiles } from "@/lib/storage/projects";

// The files of a project as they are exported: every file as a complete .PTC, system files included for samples.
export async function projectExportFiles(project: Project): Promise<ExportFile[]> {
  if (project.kind === "user") {
    const files = await listUserFiles(project.id);
    return files.map((file) => ({ name: ptcFileNameFor(file.name), type: file.type, bytes: file.bytes }));
  }

  const sources: PtcSource[] = [
    ...project.files.map((name) => ({ key: name, url: assetUrl(`/assets/${project.folder}/${name}`) })),
    ...(project.systemFiles ?? []).flatMap((key) => SYSTEM_SOURCES.filter((source) => source.key === key)),
  ];
  const loaded = await Promise.all(
    sources.map(async (source) => ({ key: source.key, entry: await loadPtcFile(source.url) })),
  );

  return loaded.map(({ key, entry }) => ({
    name: ptcFileNameFor(key),
    type: entry.file.type,
    bytes: toPtcBytes(entry.bytes, entry.file, key),
  }));
}
