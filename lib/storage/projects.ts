import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { MAX_PROJECT_NAME_LENGTH, samples, type UserProject } from "@/lib/projects";
import {
  blankFileData,
  buildPtc,
  duplicateFileName,
  normalizeFileName,
  parsePtc,
  validateFileName,
  type PtcType,
} from "@/lib/ptc/file";

const DB_NAME = "petit-tools";
const DB_VERSION = 2;
const FILES_BY_PROJECT = "byProject";

export class DuplicateNameError extends Error {
  constructor() {
    super("That name is already used by a project or sample program.");
    this.name = "DuplicateNameError";
  }
}

export class DuplicateFileNameError extends Error {
  constructor() {
    super("A file with that name already exists in this project.");
    this.name = "DuplicateFileNameError";
  }
}

// A user file is stored as a complete PTC file, so it can be downloaded or copied without rebuilding it.
export type UserFile = {
  id: string;
  projectId: string;
  name: string;
  type: PtcType;
  bytes: Uint8Array;
};

interface PetitToolsDB extends DBSchema {
  projects: {
    key: string;
    value: UserProject;
  };
  files: {
    key: string;
    value: UserFile;
    indexes: { [FILES_BY_PROJECT]: string };
  };
}

let dbPromise: Promise<IDBPDatabase<PetitToolsDB>> | undefined;

function getDb() {
  dbPromise ??= openDB<PetitToolsDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) db.createObjectStore("projects", { keyPath: "id" });
      if (oldVersion < 2) {
        const files = db.createObjectStore("files", { keyPath: "id" });
        files.createIndex(FILES_BY_PROJECT, "projectId");
      }
    },
  });
  return dbPromise;
}

export async function listUserProjects() {
  const projects = await (await getDb()).getAll("projects");
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getUserProject(id: string) {
  return (await getDb()).get("projects", id);
}

async function assertNameAvailable(name: string, excludeId?: string) {
  const key = name.trim().toLowerCase();
  if (!key) throw new Error("Enter a name.");
  const sampleTaken = samples.some((sample) => sample.name.toLowerCase() === key);
  const userTaken = (await listUserProjects()).some(
    (project) => project.id !== excludeId && project.name.trim().toLowerCase() === key,
  );
  if (sampleTaken || userTaken) throw new DuplicateNameError();
}

export async function createUserProject(name: string) {
  await assertNameAvailable(name);
  const now = new Date().toISOString();
  const project: UserProject = {
    id: crypto.randomUUID(),
    name,
    kind: "user",
    createdAt: now,
    updatedAt: now,
  };
  await (await getDb()).put("projects", project);
  return project;
}

export async function renameUserProject(id: string, name: string) {
  await assertNameAvailable(name, id);
  const db = await getDb();
  const project = await db.get("projects", id);
  if (!project) throw new Error(`Project ${id} not found`);
  const updated: UserProject = { ...project, name, updatedAt: new Date().toISOString() };
  await db.put("projects", updated);
  return updated;
}

export async function deleteUserProjects(ids: string[]) {
  const db = await getDb();
  const tx = db.transaction(["projects", "files"], "readwrite");
  const files = tx.objectStore("files");
  const keys = (await Promise.all(ids.map((id) => files.index(FILES_BY_PROJECT).getAllKeys(id)))).flat();
  await Promise.all([
    ...ids.map((id) => tx.objectStore("projects").delete(id)),
    ...keys.map((key) => files.delete(key)),
    tx.done,
  ]);
}

export async function deleteUserProject(id: string) {
  await deleteUserProjects([id]);
}

function fileId(projectId: string, name: string) {
  return `${projectId}/${name}`;
}

export async function countUserFiles(projectId: string) {
  return (await getDb()).countFromIndex("files", FILES_BY_PROJECT, projectId);
}

export async function listUserFiles(projectId: string) {
  const files = await (await getDb()).getAllFromIndex("files", FILES_BY_PROJECT, projectId);
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function assertFileNameAvailable(projectId: string, name: string) {
  if (await (await getDb()).get("files", fileId(projectId, name))) throw new DuplicateFileNameError();
}

export async function createUserFile(
  projectId: string,
  rawName: string,
  type: PtcType,
  data: Uint8Array = blankFileData(type),
) {
  const name = validateFileName(normalizeFileName(rawName));
  await assertFileNameAvailable(projectId, name);
  const file: UserFile = {
    id: fileId(projectId, name),
    projectId,
    name,
    type,
    bytes: buildPtc({ name, type, data }),
  };
  await (await getDb()).put("files", file);
  return file;
}

export type ImportedFile = { name: string; type: PtcType; data: Uint8Array; replace: boolean };

function userFileRecord(projectId: string, name: string, type: PtcType, data: Uint8Array): UserFile {
  return { id: fileId(projectId, name), projectId, name, type, bytes: buildPtc({ name, type, data }) };
}

// Creates a project with its files in one transaction, so a failed import leaves nothing behind.
export async function createUserProjectWithFiles(name: string, files: ImportedFile[]) {
  await assertNameAvailable(name);
  const now = new Date().toISOString();
  const project: UserProject = { id: crypto.randomUUID(), name, kind: "user", createdAt: now, updatedAt: now };
  const db = await getDb();
  const tx = db.transaction(["projects", "files"], "readwrite");
  await tx.objectStore("projects").put(project);
  for (const file of files) {
    await tx.objectStore("files").put(userFileRecord(project.id, file.name, file.type, file.data));
  }
  await tx.done;
  return project;
}

// Adds files to a project in one transaction. Existing files are only overwritten when marked as replace.
export async function writeUserFiles(projectId: string, files: ImportedFile[]) {
  const db = await getDb();
  const tx = db.transaction("files", "readwrite");
  for (const file of files) {
    if (!file.replace && (await tx.store.get(fileId(projectId, file.name)))) throw new DuplicateFileNameError();
  }
  for (const file of files) {
    await tx.store.put(userFileRecord(projectId, file.name, file.type, file.data));
  }
  await tx.done;
}

// Copies a file under the next free name, such as FILE2 after FILE1 and FILE3. Returns the copy's name.
export async function duplicateUserFile(projectId: string, name: string) {
  const files = await listUserFiles(projectId);
  const source = files.find((file) => file.name === name);
  if (!source) throw new Error("This file no longer exists.");
  const copy = duplicateFileName(
    name,
    files.map((file) => file.name),
  );
  const parsed = parsePtc(source.bytes);
  await writeUserFiles(projectId, [{ name: copy, type: parsed.type, data: parsed.data, replace: false }]);
  return copy;
}

// Replaces a program's data (the editor saves this way), keeping the file's name and type.
export async function saveUserFileData(projectId: string, name: string, data: Uint8Array) {
  const db = await getDb();
  const file = await db.get("files", fileId(projectId, name));
  if (!file) throw new Error(`File ${name} not found`);
  await db.put("files", { ...file, bytes: buildPtc({ name, type: file.type, data }) });
}

// Copies a file into a project under its own name, or the next free name if that's taken. Returns the copy's name.
export async function copyFileToUserProject(projectId: string, name: string, type: PtcType, data: Uint8Array) {
  const files = await listUserFiles(projectId);
  const taken = files.map((file) => file.name);
  const copy = taken.includes(name) ? duplicateFileName(name, taken) : name;
  await createUserFile(projectId, copy, type, data);
  return copy;
}

// A project name nobody is using, such as "SMMV6 copy" or "SMMV6 copy 2".
const NUMBER_SUFFIX_ROOM = 4;

export async function availableProjectName(base: string) {
  const taken = new Set([
    ...samples.map((sample) => sample.name.trim().toLowerCase()),
    ...(await listUserProjects()).map((project) => project.name.trim().toLowerCase()),
  ]);
  const stem = base.slice(0, MAX_PROJECT_NAME_LENGTH - NUMBER_SUFFIX_ROOM);
  for (let number = 1; ; number++) {
    const candidate = number === 1 ? stem : `${stem} ${number}`;
    if (!taken.has(candidate.trim().toLowerCase())) return candidate;
  }
}

export async function renameUserFile(projectId: string, oldName: string, rawName: string) {
  const name = validateFileName(normalizeFileName(rawName));
  if (name === oldName) return name;
  const db = await getDb();
  const file = await db.get("files", fileId(projectId, oldName));
  if (!file) throw new Error(`File ${oldName} not found`);
  await assertFileNameAvailable(projectId, name);

  const { data } = parsePtc(file.bytes);
  const renamed: UserFile = {
    ...file,
    id: fileId(projectId, name),
    name,
    bytes: buildPtc({ name, type: file.type, data }),
  };
  const tx = db.transaction("files", "readwrite");
  await Promise.all([tx.store.delete(file.id), tx.store.put(renamed), tx.done]);
  return name;
}

export async function deleteUserFile(projectId: string, name: string) {
  await (await getDb()).delete("files", fileId(projectId, name));
}

// Editors register a flush that writes their pending changes now. Export awaits these first, so it
// reads the latest saved data.
type SaveFlush = () => Promise<unknown>;

const flushes = new Set<SaveFlush>();

export function registerSaveFlush(flush: SaveFlush) {
  flushes.add(flush);
  return () => {
    flushes.delete(flush);
  };
}

export async function flushPendingSaves() {
  await Promise.all([...flushes].map((flush) => flush()));
}
