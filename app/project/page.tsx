"use client";

import { NameField } from "@/components/name-field";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Pencil, Trash2 } from "lucide-react";
import { AppDialog } from "@/components/app-dialog";
import { AppHeader } from "@/components/layout/app-header";
import { FileBrowser } from "@/components/viewers/file-browser";
import { CopyFileDialog } from "@/components/copy-file-dialog";
import { useNotify } from "@/components/notify-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { ExportDialog } from "@/components/export-dialog";
import { ImportDialog } from "@/components/import-dialog";
import { NewFileFields } from "@/components/new-file-fields";
import { Separator } from "@/components/ui/separator";
import { assetUrl } from "@/lib/base-path";
import { downloadBlob } from "@/lib/download";
import {
  getSample,
  MAX_PROJECT_NAME_LENGTH,
  PROGRAM_TEMPLATE_SOURCES,
  type Project,
  type SampleProject,
  type UserProject,
} from "@/lib/projects";
import {
  availableProjectName,
  copyFileToUserProject,
  createUserFile,
  createUserProject,
  deleteUserFile,
  deleteUserProject,
  duplicateUserFile,
  flushPendingSaves,
  getUserProject,
  listUserFiles,
  listUserProjects,
  renameUserFile,
  renameUserProject,
  saveUserFileData,
  type UserFile,
} from "@/lib/storage/projects";
import { PTC_NAME_LENGTH, baseName, parsePtc, ptcFileNameFor, toPtcBytes, type PtcType } from "@/lib/ptc/file";
import { usePtcFiles, type LoadedFile, type LoadResult, type PtcSource } from "@/lib/ptc/load";
import { SYSTEM_FILE_KEYS, systemId, systemKeyOf } from "@/lib/system/files";
import { useSystemFiles } from "@/lib/system/use-system";

const NO_FILES: string[] = [];
const NO_SOURCES: PtcSource[] = [];

type FileAction = { kind: "new"; type: PtcType } | { kind: "rename"; name: string } | { kind: "delete"; name: string };

function userFileResults(files: UserFile[] | undefined): Record<string, LoadResult> {
  const results: Record<string, LoadResult> = {};
  for (const { name, bytes } of files ?? []) {
    try {
      results[name] = { file: parsePtc(bytes), bytes };
    } catch (error) {
      results[name] = error instanceof Error ? error : new Error(String(error));
    }
  }
  return results;
}

export default function ProjectPage() {
  return (
    <Suspense>
      <ProjectWorkspace />
    </Suspense>
  );
}

function sampleSources(sample: SampleProject | undefined): PtcSource[] {
  if (!sample) return NO_SOURCES;
  return sample.files.map((name) => ({ key: name, url: assetUrl(`/assets/${sample.folder}/${name}`) }));
}

function downloadSelected(entry: LoadedFile | undefined, name: string | null) {
  if (!entry || !name) return;
  const bytes = toPtcBytes(entry.bytes, entry.file, name);
  downloadBlob(new Blob([new Uint8Array(bytes)]), ptcFileNameFor(name));
}

function downloadFileById(id: string, system: Record<string, LoadResult>, loaded: Record<string, LoadResult>) {
  const key = systemKeyOf(id);
  const entry = key ? system[key] : loaded[id];
  if (entry && !(entry instanceof Error)) downloadSelected(entry, key ?? id);
}

function ProjectWorkspace() {
  const params = useSearchParams();
  const id = params.get("id");
  const router = useRouter();
  const sample = id ? getSample(id) : undefined;
  const [userProject, setUserProject] = useState<UserProject | null | undefined>(undefined);
  const [userFiles, setUserFiles] = useState<UserFile[] | undefined>(undefined);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [fileAction, setFileAction] = useState<FileAction | null>(null);
  // The open file is kept in the URL (`file`), so a refresh reopens it.
  const [picked, setPickedState] = useState<string | null>(() => params.get("file"));
  function setPicked(name: string | null) {
    setPickedState(name);
    const url = new URL(window.location.href);
    if (name) url.searchParams.set("file", name);
    else url.searchParams.delete("file");
    window.history.replaceState(window.history.state, "", url);
  }
  const [exportOpen, setExportOpen] = useState(false);
  const [exportSession, setExportSession] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importSession, setImportSession] = useState(0);
  const [copyFileId, setCopyFileId] = useState<string | null>(null);
  const [copyProjects, setCopyProjects] = useState<UserProject[]>([]);
  const notify = useNotify();

  const sources = useMemo(() => sampleSources(sample), [sample]);
  const sampleLoaded = usePtcFiles(sources);
  const programTemplatesOpen = fileAction?.kind === "new" && fileAction.type === "PRG";
  const programTemplates = usePtcFiles(programTemplatesOpen ? PROGRAM_TEMPLATE_SOURCES : NO_SOURCES);
  const userLoaded = useMemo(() => userFileResults(userFiles), [userFiles]);
  const userNames = useMemo(() => (userFiles ?? []).map((file) => file.name), [userFiles]);
  const system = useSystemFiles();

  useEffect(() => {
    if (!id || getSample(id)) return;
    let active = true;
    getUserProject(id).then(async (project) => {
      const projectFiles = project ? await listUserFiles(project.id) : undefined;
      if (!active) return;
      setUserProject(project ?? null);
      setUserFiles(projectFiles);
    });
    return () => {
      active = false;
    };
  }, [id]);

  async function refreshFiles(projectId: string) {
    setUserFiles(await listUserFiles(projectId));
  }

  async function duplicateFile(projectId: string, name: string) {
    const copy = await duplicateUserFile(projectId, name);
    await refreshFiles(projectId);
    setPicked(copy);
  }

  const notFound = !sample && (!id || userProject === null);
  if (notFound) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-muted-foreground">Project not found.</p>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to projects
        </Link>
      </div>
    );
  }

  const project: Project | undefined = sample ?? userProject ?? undefined;
  if (!project) return <div className="flex-1" />;

  const files = sample ? sample.files : userNames;
  const loaded = sample ? sampleLoaded : userLoaded;
  const systemKeys = sample?.systemFiles ?? NO_FILES;
  const selectable = [...files, ...systemKeys.map(systemId)];
  const selected = picked && selectable.includes(picked) ? picked : (files[0] ?? null);
  const loadedFiles = files.flatMap((name) => {
    const entry = loaded[name];
    return entry && !(entry instanceof Error) ? [{ name, entry }] : [];
  });
  const systemFiles = systemKeys.flatMap((key) => {
    const entry = system[key];
    return entry && !(entry instanceof Error) ? [{ name: key, entry }] : [];
  });
  const projectReady =
    files.length > 0 && loadedFiles.length === files.length && systemFiles.length === systemKeys.length;
  const exportFiles = [...loadedFiles, ...systemFiles].map(({ name, entry }) => ({
    name: ptcFileNameFor(name),
    type: entry.file.type,
    bytes: toPtcBytes(entry.bytes, entry.file, name),
  }));
  const isUser = project.kind === "user";
  const projectId = project.id;
  const projectName = project.name;

  async function saveFile(name: string, data: Uint8Array) {
    if (!isUser) return;
    await saveUserFileData(projectId, name, data);
    await refreshFiles(projectId);
  }

  async function openCopy(id: string) {
    setCopyProjects(await listUserProjects());
    setCopyFileId(id);
  }

  async function copyFile(id: string, target: UserProject | null) {
    setCopyFileId(null);
    const key = systemKeyOf(id);
    const entry = key ? system[key] : sampleLoaded[id];
    if (!entry || entry instanceof Error) {
      notify("This file can't be copied yet. Try again in a moment.");
      return;
    }
    try {
      const destination = target ?? (await createUserProject(await availableProjectName(`${projectName} copy`)));
      const copy = await copyFileToUserProject(destination.id, baseName(key ?? id), entry.file.type, entry.file.data);
      notify(`Copied ${copy} to ${destination.name}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "The file couldn't be copied.");
    }
  }
  const templateFiles = programTemplatesOpen ? programTemplates : system;
  const newFileTemplates = programTemplatesOpen
    ? PROGRAM_TEMPLATE_SOURCES.map((source) => source.key)
    : fileAction?.kind === "new"
      ? SYSTEM_FILE_KEYS.filter((key) => {
          const entry = system[key];
          return entry && !(entry instanceof Error) && entry.file.type === fileAction.type;
        })
      : [];

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader
        backHref="/"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={!projectReady}
              onClick={async () => {
                await flushPendingSaves();
                if (isUser) await refreshFiles(projectId);
                setExportSession((session) => session + 1);
                setExportOpen(true);
              }}
            >
              <Download />
              Export
            </Button>
            {project.kind === "user" && (
              <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 />
                Delete
              </Button>
            )}
          </>
        }
      >
        <Separator orientation="vertical" className="h-5" />
        <h1 className="min-w-0">
          {project.kind === "user" ? (
            <button
              type="button"
              title="Rename project"
              onClick={() => setRenameOpen(true)}
              className="group flex min-w-0 items-center gap-2 px-2 py-1 hover:bg-accent"
            >
              <span className="truncate font-semibold">{project.name}</span>
              <Pencil className="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
          ) : (
            <span className="block truncate font-semibold">{project.name}</span>
          )}
        </h1>
      </AppHeader>

      <FileBrowser
        names={files}
        systemKeys={systemKeys}
        systemOnly={sample?.category === "system"}
        loaded={loaded}
        system={system}
        selected={selected}
        onSelectAction={setPicked}
        onNewFileAction={isUser ? (type) => setFileAction({ kind: "new", type }) : undefined}
        onImportAction={
          isUser
            ? () => {
                setImportSession((session) => session + 1);
                setImportOpen(true);
              }
            : undefined
        }
        onDownloadAction={(id) => downloadFileById(id, system, loaded)}
        onDuplicateAction={isUser ? (name) => void duplicateFile(project.id, name) : undefined}
        onRenameAction={isUser ? (name) => setFileAction({ kind: "rename", name }) : undefined}
        onDeleteAction={isUser ? (name) => setFileAction({ kind: "delete", name }) : undefined}
        onSaveFileAction={isUser ? saveFile : undefined}
        onCopyAction={isUser ? undefined : (id) => void openCopy(id)}
        labelAction={isUser ? (name) => `${name}.PTC` : undefined}
      />

      {copyFileId && (
        <CopyFileDialog
          fileName={ptcFileNameFor(systemKeyOf(copyFileId) ?? copyFileId)}
          projects={copyProjects}
          onOpenChangeAction={(open) => {
            if (!open) setCopyFileId(null);
          }}
          onConfirmAction={(target) => copyFile(copyFileId, target)}
        />
      )}

      {isUser && (
        <ImportDialog
          key={`import-${importSession}`}
          open={importOpen}
          onOpenChangeAction={setImportOpen}
          target={{ kind: "project", projectId: project.id, existingNames: userNames }}
          onImportedAction={async ({ names }) => {
            await refreshFiles(project.id);
            if (names[0]) setPicked(names[0]);
          }}
        />
      )}

      <ExportDialog
        key={`export-${exportSession}`}
        open={exportOpen}
        onOpenChangeAction={setExportOpen}
        projectName={project.name}
        files={exportFiles}
      />

      {isUser && (
        <>
          <AppDialog
            open={fileAction?.kind === "new"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title={fileAction?.kind === "new" ? `New ${fileAction.type} file` : "New file"}
            description={`Files are stored in this browser. Names use up to ${PTC_NAME_LENGTH} letters, digits or underscores.`}
            confirmLabel="Create"
            onConfirmAction={async (data) => {
              if (fileAction?.kind !== "new") return;
              const templateKey = String(data.get("template") ?? "");
              const source = templateKey ? templateFiles[templateKey] : undefined;
              if (templateKey && (!source || source instanceof Error)) {
                throw new Error("That template hasn't loaded yet. Try again in a moment.");
              }
              const templateData = source && !(source instanceof Error) ? source.file.data : undefined;
              const created = await createUserFile(
                project.id,
                String(data.get("name") ?? ""),
                fileAction.type,
                templateData,
              );
              await refreshFiles(project.id);
              setPicked(created.name);
            }}
          >
            <NewFileFields templates={newFileTemplates} />
          </AppDialog>
          <AppDialog
            open={fileAction?.kind === "rename"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title="Rename file"
            description={`Names use up to ${PTC_NAME_LENGTH} letters, digits or underscores.`}
            confirmLabel="Save"
            onConfirmAction={async (data) => {
              if (fileAction?.kind !== "rename") return;
              const renamed = await renameUserFile(project.id, fileAction.name, String(data.get("name") ?? ""));
              await refreshFiles(project.id);
              setPicked(renamed);
            }}
          >
            <NameField
              id="file-name"
              defaultValue={fileAction?.kind === "rename" ? fileAction.name : ""}
              autoFocus
              maxLength={PTC_NAME_LENGTH}
              mono
            />
          </AppDialog>
          <AppDialog
            open={fileAction?.kind === "delete"}
            onOpenChangeAction={(open) => {
              if (!open) setFileAction(null);
            }}
            title="Delete file?"
            description={`"${fileAction?.kind === "delete" ? fileAction.name : ""}.PTC" will be removed from this browser. This cannot be undone.`}
            confirmLabel="Delete"
            destructive
            onConfirmAction={async () => {
              if (fileAction?.kind !== "delete") return;
              await deleteUserFile(project.id, fileAction.name);
              await refreshFiles(project.id);
              setPicked(null);
            }}
          />
          <AppDialog
            open={renameOpen}
            onOpenChangeAction={setRenameOpen}
            title="Rename project"
            description="The new name is saved in this browser."
            confirmLabel="Save"
            onConfirmAction={async (data) => {
              const name = String(data.get("name") ?? "").trim();
              if (name === project.name) return;
              setUserProject(await renameUserProject(project.id, name));
            }}
          >
            <NameField id="project-name" defaultValue={project.name} autoFocus maxLength={MAX_PROJECT_NAME_LENGTH} />
          </AppDialog>
          <AppDialog
            open={deleteOpen}
            onOpenChangeAction={setDeleteOpen}
            title="Delete project?"
            description={`"${project.name}" will be removed from this browser. This cannot be undone.`}
            confirmLabel="Delete"
            destructive
            onConfirmAction={async () => {
              await deleteUserProject(project.id);
              router.push("/");
            }}
          />
        </>
      )}
    </div>
  );
}
