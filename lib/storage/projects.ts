import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { samples, type UserProject } from "@/lib/projects";

const DB_NAME = "petit-tools";
const DB_VERSION = 1;

export class DuplicateNameError extends Error {
  constructor() {
    super("That name is already used by a project or sample program.");
    this.name = "DuplicateNameError";
  }
}

interface PetitToolsDB extends DBSchema {
  projects: {
    key: string;
    value: UserProject;
  };
}

let dbPromise: Promise<IDBPDatabase<PetitToolsDB>> | undefined;

function getDb() {
  dbPromise ??= openDB<PetitToolsDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      db.createObjectStore("projects", { keyPath: "id" });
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

export async function deleteUserProject(id: string) {
  await (await getDb()).delete("projects", id);
}
