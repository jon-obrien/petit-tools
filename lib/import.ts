import { extractArchive, isArchiveName } from "@/lib/archive/archive";
import {
  normalizeFileName,
  parsePtc,
  parseProgramFile,
  validateFileName,
  type PtcFile,
  type PtcType,
} from "@/lib/ptc/file";

export type ImportEntry = {
  id: string;
  source: string;
  name: string | null;
  type: PtcType | null;
  data: Uint8Array | null;
  error: string | null;
};

const IMPORTABLE_EXTENSION = /\.(ptc|prg)$/i;
const MACOS_METADATA_FOLDER = "__MACOSX/";

function baseNameOf(source: string) {
  return source.split("/").pop() ?? source;
}

function isImportablePath(path: string) {
  if (path.includes(MACOS_METADATA_FOLDER)) return false;
  return IMPORTABLE_EXTENSION.test(baseNameOf(path)) && !baseNameOf(path).startsWith("._");
}

// Reads a .PTC or bare .PRG file. The file name becomes the PTC name, so it must follow the file name rules.
function entryFor(id: string, source: string, bytes: Uint8Array): ImportEntry {
  const base = baseNameOf(source);
  const fail = (error: string): ImportEntry => ({ id, source, name: null, type: null, data: null, error });

  if (!IMPORTABLE_EXTENSION.test(base)) return fail("Only .PTC, .PRG, .zip and .7z files can be imported.");
  try {
    const parsed = /\.prg$/i.test(base) ? parseProgramFile(bytes) : parsePtc(bytes);
    const name = validateFileName(normalizeFileName(base.replace(IMPORTABLE_EXTENSION, "")));
    return { id, source, name, type: parsed.type, data: parsed.data, error: null };
  } catch (err) {
    return fail(err instanceof Error ? err.message : "This file can't be read.");
  }
}

// Turns a .PTC rebuilt from QR codes into an import entry, checking its name the same way as a file.
export function entryFromPtc(id: string, source: string, file: PtcFile): ImportEntry {
  try {
    const name = validateFileName(normalizeFileName(file.name));
    return { id, source, name, type: file.type, data: file.data, error: null };
  } catch (err) {
    return {
      id,
      source,
      name: null,
      type: null,
      data: null,
      error: err instanceof Error ? err.message : "This file can't be read.",
    };
  }
}

// Reads the chosen files. Zip and 7z archives are opened and their .PTC and .PRG files are read, at any folder depth.
export async function readImportFiles(files: File[]): Promise<ImportEntry[]> {
  const entries: ImportEntry[] = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isArchiveName(file.name)) {
      entries.push(entryFor(String(entries.length), file.name, bytes));
      continue;
    }
    try {
      const contents = await extractArchive(file.name, bytes);
      for (const [path, data] of Object.entries(contents)) {
        if (!isImportablePath(path)) continue;
        entries.push(entryFor(String(entries.length), `${file.name}/${path}`, data));
      }
    } catch (err) {
      entries.push({
        id: String(entries.length),
        source: file.name,
        name: null,
        type: null,
        data: null,
        error: err instanceof Error ? err.message : "This archive can't be opened.",
      });
    }
  }
  return entries;
}

// The name suggested for a new project: the first file's name without its extension.
export function suggestedProjectName(sources: string[]) {
  return (sources[0] ?? "").replace(/\.(zip|7z|ptc|prg)$/i, "");
}
