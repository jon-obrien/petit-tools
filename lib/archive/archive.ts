import { unzipSync, zipSync } from "fflate";
import { assetUrl } from "@/lib/base-path";
import type { SevenZipModule, SevenZipModuleFactory } from "7z-wasm";

// 7-Zip runs as WebAssembly. Its files are served from public/assets/7z, and a fresh instance is made per archive.
// The script is loaded as a plain file, since the bundler can't build the package's Node-only code for the browser.
const SEVEN_ZIP_ASSETS = assetUrl("/assets/7z");
const SEVEN_ZIP_SCRIPT = `${SEVEN_ZIP_ASSETS}/7zz.umd.js`;
const WORK_INPUT = "/input";
const WORK_OUTPUT = "/output";
const WORK_ARCHIVE = "/archive.7z";

export const ARCHIVE_FORMATS = [
  { value: "zip", label: "Zip", extension: "zip" },
  { value: "7z", label: "7z", extension: "7z" },
] as const;

export type ArchiveFormat = (typeof ARCHIVE_FORMATS)[number]["value"];

const SEVEN_ZIP_EXTENSION = /\.7z$/i;
const ARCHIVE_EXTENSION = /\.(zip|7z)$/i;

export function isArchiveName(name: string) {
  return ARCHIVE_EXTENSION.test(name);
}

export function archiveExtension(format: ArchiveFormat) {
  return ARCHIVE_FORMATS.find((item) => item.value === format)?.extension ?? "zip";
}

let factoryLoad: Promise<SevenZipModuleFactory> | null = null;

function loadFactory() {
  factoryLoad ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SEVEN_ZIP_SCRIPT;
    script.onload = () => {
      const factory = (window as unknown as { SevenZip?: SevenZipModuleFactory }).SevenZip;
      if (factory) resolve(factory);
      else reject(new Error("7-Zip couldn't be loaded."));
    };
    script.onerror = () => reject(new Error("7-Zip couldn't be loaded."));
    document.head.appendChild(script);
  });

  return factoryLoad;
}

async function newSevenZip(): Promise<SevenZipModule> {
  const factory = await loadFactory();

  return factory({
    locateFile: (path) => `${SEVEN_ZIP_ASSETS}/${path}`,
    print: () => {},
    printErr: () => {},
  });
}

// 7-Zip returns its exit code. Anything other than 0 means the archive could not be read or written.
function runSevenZip(sevenZip: SevenZipModule, args: string[], failure: string) {
  let code: unknown;
  try {
    code = sevenZip.callMain(args);
  } catch (err) {
    code = (err as { status?: unknown }).status;
  }
  if (code !== 0) throw new Error(failure);
}

function collectFiles(sevenZip: SevenZipModule, dir: string, prefix: string, files: Record<string, Uint8Array>) {
  for (const name of sevenZip.FS.readdir(dir)) {
    if (name === "." || name === "..") continue;
    const path = `${dir}/${name}`;
    const relative = prefix ? `${prefix}/${name}` : name;
    if (sevenZip.FS.isDir(sevenZip.FS.stat(path).mode)) {
      collectFiles(sevenZip, path, relative, files);
    } else {
      files[relative] = sevenZip.FS.readFile(path);
    }
  }
}

async function extract7z(bytes: Uint8Array): Promise<Record<string, Uint8Array>> {
  const sevenZip = await newSevenZip();
  sevenZip.FS.mkdir(WORK_OUTPUT);
  sevenZip.FS.writeFile(WORK_ARCHIVE, bytes);
  runSevenZip(sevenZip, ["x", WORK_ARCHIVE, `-o${WORK_OUTPUT}`, "-y"], "This archive can't be opened.");
  const files: Record<string, Uint8Array> = {};
  collectFiles(sevenZip, WORK_OUTPUT, "", files);

  return files;
}

async function create7z(entries: Record<string, Uint8Array>): Promise<Uint8Array> {
  const sevenZip = await newSevenZip();
  sevenZip.FS.mkdir(WORK_INPUT);
  for (const [name, data] of Object.entries(entries)) sevenZip.FS.writeFile(`${WORK_INPUT}/${name}`, data);
  sevenZip.FS.chdir(WORK_INPUT);
  runSevenZip(sevenZip, ["a", "-t7z", WORK_ARCHIVE, ...Object.keys(entries)], "The 7z archive couldn't be created.");

  return sevenZip.FS.readFile(WORK_ARCHIVE);
}

// Opens a zip or 7z archive, returning each file by its path inside the archive.
export async function extractArchive(name: string, bytes: Uint8Array): Promise<Record<string, Uint8Array>> {
  if (SEVEN_ZIP_EXTENSION.test(name)) return extract7z(bytes);

  return unzipSync(bytes);
}

// Packs files, keyed by their names inside the archive, into a zip or 7z archive.
export async function createArchive(entries: Record<string, Uint8Array>, format: ArchiveFormat): Promise<Uint8Array> {
  if (format === "7z") return create7z(entries);

  return zipSync(entries);
}
